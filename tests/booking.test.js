process.env.SESSION_SECRET = 'test-secret';
process.env.PAYSTACK_SECRET_KEY = 'sk_test_unit';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const { openDb } = require('../database/database');
const B = require('../services/booking');
const { issueOtp, checkOtp } = require('../services/otp');
const paystack = require('../services/paystack');

function setup(totalRooms = 1) {
  const db = openDb(':memory:');
  const u = (role, email) => Number(db.prepare("INSERT INTO users (role,full_name,email,password_hash,email_verified) VALUES (?,?,?,?,1)").run(role, role, email, 'x').lastInsertRowid);
  const mgr = u('manager', 'm@x.com'), s1 = u('student', 's1@x.com'), s2 = u('student', 's2@x.com');
  const h = Number(db.prepare("INSERT INTO hostels (manager_id,name,university,location,address,contact_phone) VALUES (?,?,?,?,?,?)").run(mgr, 'H', 'KNUST', 'Ayeduase', 'addr', '0200000000').lastInsertRowid);
  const room = Number(db.prepare("INSERT INTO rooms (hostel_id,name,occupancy,total_rooms,available_rooms,price_year,price_semester) VALUES (?,?,?,?,?,?,?)").run(h, 'R1', 2, totalRooms, totalRooms, 5000, 2800).lastInsertRowid);
  return { db, mgr, s1, s2, room };
}
const avail = (db, id) => db.prepare('SELECT available_rooms a FROM rooms WHERE id=?').get(id).a;
const book = (db, studentId, roomId, duration = 'year') => B.createBooking(db, { studentId, roomId, academicYear: '2026/2027', duration });

test('prevents two students taking the last room', () => {
  const { db, s1, s2, room } = setup(1);
  book(db, s1, room);
  assert.throws(() => book(db, s2, room), /no longer available/);
  assert.strictEqual(avail(db, room), 0);
});
test('independent semester and year prices are used', () => {
  const { db, s1, s2, room } = setup(2);
  assert.strictEqual(book(db, s1, room, 'semester').total_price, 2800);
  assert.strictEqual(book(db, s2, room, 'year').total_price, 5000);
});
test('one active booking per student per academic year', () => {
  const { db, s1, room } = setup(3);
  book(db, s1, room);
  assert.throws(() => book(db, s1, room), /already have an active booking/);
});
test('cancellation restores availability; others cannot cancel', () => {
  const { db, s1, s2, room } = setup(1);
  const b = book(db, s1, room);
  assert.throws(() => B.cancelBooking(db, { bookingId: b.id, userId: s2, role: 'student' }), /not found/);
  B.cancelBooking(db, { bookingId: b.id, userId: s1, role: 'student' });
  assert.strictEqual(avail(db, room), 1);
  assert.doesNotThrow(() => book(db, s2, room));
});
test('expired holds release rooms', () => {
  const { db, s1, s2, room } = setup(1);
  const b = book(db, s1, room);
  db.prepare("UPDATE bookings SET expires_at=datetime('now','-1 minute') WHERE id=?").run(b.id);
  assert.doesNotThrow(() => book(db, s2, room));
});
function pay(db, b, amount) {
  db.prepare("INSERT INTO payments (booking_id,reference,amount_pesewas) VALUES (?,?,?)").run(b.id, 'CSPAY-T' + b.id, amount);
  return 'CSPAY-T' + b.id;
}
test('payment success confirms once and is idempotent; wrong amount rejected', () => {
  const { db, s1, s2, room } = setup(2);
  const b = book(db, s1, room);
  const ref = pay(db, b, 500000);
  const r1 = B.applyPayment(db, ref, { outcome: 'success', amountPesewas: 500000, currency: 'GHS' });
  assert.strictEqual(r1.booking.booking_status, 'confirmed'); assert.ok(r1.justConfirmed);
  const r2 = B.applyPayment(db, ref, { outcome: 'success', amountPesewas: 500000, currency: 'GHS' });
  assert.ok(r2.duplicate && !r2.justConfirmed);
  const b2 = book(db, s2, room, 'year'); const ref2 = pay(db, b2, 500000);
  const r3 = B.applyPayment(db, ref2, { outcome: 'success', amountPesewas: 100, currency: 'GHS' });
  assert.ok(r3.mismatch); assert.strictEqual(r3.booking.booking_status, 'pending');
});
test('failed payment keeps hold but records failure', () => {
  const { db, s1, room } = setup(1);
  const b = book(db, s1, room); const ref = pay(db, b, 500000);
  const r = B.applyPayment(db, ref, { outcome: 'failed' });
  assert.strictEqual(r.booking.payment_status, 'failed');
});
test('paid booking cancelled -> refund_pending and room restored', () => {
  const { db, s1, room } = setup(1);
  const b = book(db, s1, room); B.applyPayment(db, pay(db, b, 500000), { outcome: 'success', amountPesewas: 500000, currency: 'GHS' });
  const c = B.cancelBooking(db, { bookingId: b.id, userId: s1, role: 'student' });
  assert.strictEqual(c.payment_status, 'refund_pending'); assert.strictEqual(avail(db, room), 1);
});
test('OTP verifies, rejects wrong code', () => {
  const { db, s1 } = setup();
  db.prepare('UPDATE users SET email_verified=0 WHERE id=?').run(s1);
  const code = issueOtp(db, s1);
  assert.throws(() => checkOtp(db, s1, code === '000000' ? '111111' : '000000'), /Incorrect/);
  checkOtp(db, s1, code);
  assert.strictEqual(db.prepare('SELECT email_verified v FROM users WHERE id=?').get(s1).v, 1);
});
test('Paystack webhook signature verification', () => {
  const body = Buffer.from('{"event":"charge.success"}');
  const sig = crypto.createHmac('sha512', 'sk_test_unit').update(body).digest('hex');
  assert.ok(paystack.verifySignature(body, sig));
  assert.ok(!paystack.verifySignature(body, 'deadbeef'));
  assert.ok(!paystack.verifySignature(Buffer.from('tampered'), sig));
});
