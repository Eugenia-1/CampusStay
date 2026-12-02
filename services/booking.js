const crypto = require('crypto');
const { HttpError } = require('./errors');
const ACTIVE = "('pending','confirmed')";
const holdMinutes = () => Number(process.env.BOOKING_HOLD_MINUTES || 30);
const cancelDays = () => Number(process.env.CANCEL_WINDOW_DAYS || 7);

function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { try { db.exec('ROLLBACK'); } catch (_) {} throw e; }
}
const release = (db, roomId) =>
  db.prepare('UPDATE rooms SET available_rooms = MIN(available_rooms + 1, total_rooms) WHERE id=?').run(roomId);
const takeRoom = (db, roomId) =>
  db.prepare('UPDATE rooms SET available_rooms = available_rooms - 1 WHERE id=? AND available_rooms > 0').run(roomId).changes === 1;

const FULL = `SELECT b.*, h.name AS hostel_name, h.university, r.name AS room_name, r.occupancy,
  u.full_name AS student_name, u.email AS student_email
  FROM bookings b JOIN hostels h ON h.id=b.hostel_id JOIN rooms r ON r.id=b.room_id JOIN users u ON u.id=b.student_id`;
const getBooking = (db, id) => db.prepare(FULL + ' WHERE b.id=?').get(id);

function expireStale(db) {
  tx(db, () => {
    const rows = db.prepare("SELECT id, room_id FROM bookings WHERE booking_status='pending' AND expires_at <= datetime('now')").all();
    for (const b of rows) {
      db.prepare("UPDATE bookings SET booking_status='expired' WHERE id=?").run(b.id);
      release(db, b.room_id);
    }
  });
}

function createBooking(db, { studentId, roomId, academicYear, duration }) {
  if (!['semester', 'year'].includes(duration)) throw new HttpError(400, 'Duration must be "semester" or "year".');
  const m = /^(\d{4})\/(\d{4})$/.exec(String(academicYear || ''));
  if (!m || Number(m[2]) !== Number(m[1]) + 1) throw new HttpError(400, 'Academic year must look like 2026/2027.');
  expireStale(db);
  const id = tx(db, () => {
    const room = db.prepare('SELECT * FROM rooms WHERE id=?').get(roomId);
    if (!room) throw new HttpError(404, 'Room not found.');
    const existing = db.prepare(`SELECT 1 FROM bookings WHERE student_id=? AND academic_year=? AND booking_status IN ${ACTIVE}`).get(studentId, academicYear);
    if (existing) throw new HttpError(409, 'You already have an active booking for this academic year.');
    if (!takeRoom(db, roomId)) throw new HttpError(409, 'This room type is no longer available.');
    const price = duration === 'year' ? room.price_year : room.price_semester;
    const reference = 'CS-' + new Date().getFullYear() + '-' + crypto.randomBytes(4).toString('hex').toUpperCase();
    const r = db.prepare(`INSERT INTO bookings (reference, student_id, hostel_id, room_id, academic_year, duration, total_price, expires_at)
      VALUES (?,?,?,?,?,?,?, datetime('now', ?))`)
      .run(reference, studentId, room.hostel_id, roomId, academicYear, duration, price, `+${holdMinutes()} minutes`);
    return Number(r.lastInsertRowid);
  });
  return getBooking(db, id);
}

// role: 'student' (own booking, within cancel window if paid) or 'manager' (own hostel's bookings)
function cancelBooking(db, { bookingId, userId, role }) {
  tx(db, () => {
    const b = db.prepare('SELECT b.*, h.manager_id FROM bookings b JOIN hostels h ON h.id=b.hostel_id WHERE b.id=?').get(bookingId);
    if (!b || (role === 'student' ? b.student_id !== userId : b.manager_id !== userId)) throw new HttpError(404, 'Booking not found.');
    if (!['pending', 'confirmed'].includes(b.booking_status)) throw new HttpError(409, 'This booking can no longer be cancelled.');
    if (role === 'student' && b.booking_status === 'confirmed') {
      const ok = db.prepare("SELECT (created_at >= datetime('now', ?)) AS ok FROM bookings WHERE id=?").get(`-${cancelDays()} days`, bookingId).ok;
      if (!ok) throw new HttpError(403, `Paid bookings can only be cancelled within ${cancelDays()} days. Contact the hostel manager.`);
    }
    db.prepare("UPDATE bookings SET booking_status='cancelled', payment_status=CASE WHEN payment_status='paid' THEN 'refund_pending' ELSE payment_status END WHERE id=?").run(bookingId);
    release(db, b.room_id);
  });
  return getBooking(db, bookingId);
}

// outcome: 'success' | 'failed' | 'abandoned'. Idempotent: a payment already marked success is never processed twice.
function applyPayment(db, reference, { outcome, amountPesewas, currency, raw }) {
  return tx(db, () => {
    const p = db.prepare('SELECT * FROM payments WHERE reference=?').get(reference);
    if (!p) throw new HttpError(404, 'Unknown payment reference.');
    const rawText = raw ? JSON.stringify(raw).slice(0, 4000) : null;
    if (p.status === 'success') return { duplicate: true, booking: getBooking(db, p.booking_id), justConfirmed: false };
    const b = db.prepare('SELECT * FROM bookings WHERE id=?').get(p.booking_id);
    let justConfirmed = false;
    if (outcome === 'success') {
      if (amountPesewas !== p.amount_pesewas || currency !== p.currency) {
        db.prepare("UPDATE payments SET status='amount_mismatch', gateway_response=? WHERE id=?").run(rawText, p.id);
        return { mismatch: true, booking: getBooking(db, b.id), justConfirmed };
      }
      db.prepare("UPDATE payments SET status='success', paid_at=datetime('now'), gateway_response=? WHERE id=?").run(rawText, p.id);
      if (b.booking_status === 'pending') {
        db.prepare("UPDATE bookings SET booking_status='confirmed', payment_status='paid' WHERE id=?").run(b.id);
        justConfirmed = true;
      } else if (b.booking_status !== 'confirmed') {
        // Paid after the hold lapsed or after cancellation: re-take the room if still possible, else flag for refund.
        const clash = db.prepare(`SELECT 1 FROM bookings WHERE student_id=? AND academic_year=? AND booking_status IN ${ACTIVE}`).get(b.student_id, b.academic_year);
        if (!clash && takeRoom(db, b.room_id)) {
          db.prepare("UPDATE bookings SET booking_status='confirmed', payment_status='paid' WHERE id=?").run(b.id);
          justConfirmed = true;
        } else db.prepare("UPDATE bookings SET payment_status='refund_pending' WHERE id=?").run(b.id);
      }
    } else {
      db.prepare('UPDATE payments SET status=?, gateway_response=? WHERE id=?').run(outcome, rawText, p.id);
      if (b.booking_status === 'pending') db.prepare('UPDATE bookings SET payment_status=? WHERE id=?').run(outcome, b.id);
    }
    return { booking: getBooking(db, b.id), justConfirmed };
  });
}
module.exports = { tx, createBooking, cancelBooking, applyPayment, expireStale, getBooking, FULL };
