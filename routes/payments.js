const router = require('express').Router();
const crypto = require('crypto');
const B = require('../services/booking');
const paystack = require('../services/paystack');
const mail = require('../services/email');
const { HttpError } = require('../services/errors');
const { requireRole, wrap } = require('../middleware/auth');

async function applyAndNotify(db, reference, result) {
  const r = B.applyPayment(db, reference, result);
  if (r.justConfirmed) mail.sendBookingConfirmation(r.booking.student_email, r.booking).catch((e) => console.error('Confirmation email failed:', e.message));
  return r;
}

router.post('/initialize', requireRole('student'), wrap(async (req, res) => {
  const db = req.app.locals.db; B.expireStale(db);
  const b = B.getBooking(db, Number((req.body || {}).bookingId));
  if (!b || b.student_id !== req.session.userId) throw new HttpError(404, 'Booking not found.');
  if (b.booking_status !== 'pending') throw new HttpError(409, 'This booking is not awaiting payment.');
  const reference = 'CSPAY-' + crypto.randomBytes(8).toString('hex').toUpperCase();
  const amountPesewas = Math.round(b.total_price * 100);
  db.prepare('INSERT INTO payments (booking_id, reference, amount_pesewas, currency, is_test) VALUES (?,?,?,?,?)')
    .run(b.id, reference, amountPesewas, 'GHS', paystack.isTestMode() ? 1 : 0);
  try {
    const data = await paystack.initialize({
      email: b.student_email, amountPesewas, reference,
      callbackUrl: `${process.env.APP_BASE_URL || 'http://localhost:3000'}/booking.html?id=${b.id}`,
      metadata: { booking_reference: b.reference, booking_id: b.id },
    });
    res.json({ authorizationUrl: data.authorization_url, reference, testMode: paystack.isTestMode() });
  } catch (e) {
    db.prepare("UPDATE payments SET status='init_failed' WHERE reference=?").run(reference);
    throw e;
  }
}));

// Called by booking.html after Paystack redirects back: server-side verification with Paystack.
router.get('/verify', requireRole('student'), wrap(async (req, res) => {
  const db = req.app.locals.db, reference = String(req.query.reference || '');
  const p = db.prepare('SELECT p.*, b.student_id FROM payments p JOIN bookings b ON b.id=p.booking_id WHERE p.reference=?').get(reference);
  if (!p || p.student_id !== req.session.userId) throw new HttpError(404, 'Payment not found.');
  const data = await paystack.verify(reference);
  const outcome = paystack.outcome(data.status);
  if (!outcome) return res.json({ status: data.status, booking: B.getBooking(db, p.booking_id) });
  const r = await applyAndNotify(db, reference, { outcome, amountPesewas: data.amount, currency: data.currency, raw: { status: data.status, gateway_response: data.gateway_response, channel: data.channel } });
  res.json({ status: data.status, mismatch: !!r.mismatch, booking: r.booking, testMode: !!p.is_test });
}));

// Paystack webhook: signature (HMAC-SHA512 of raw body) is checked before anything is trusted.
router.post('/webhook', wrap(async (req, res) => {
  if (!paystack.verifySignature(req.rawBody, req.get('x-paystack-signature'))) return res.status(401).end();
  const { event, data } = req.body || {};
  const db = req.app.locals.db;
  if (data && data.reference && db.prepare('SELECT 1 FROM payments WHERE reference=?').get(data.reference)) {
    const outcome = event === 'charge.success' ? 'success' : null;
    if (outcome) await applyAndNotify(db, data.reference, { outcome, amountPesewas: data.amount, currency: data.currency, raw: { event, status: data.status } });
  }
  res.sendStatus(200);
}));
module.exports = router;
