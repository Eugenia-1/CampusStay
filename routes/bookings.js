const router = require('express').Router();
const B = require('../services/booking');
const { requireRole, wrap } = require('../middleware/auth');

router.post('/', requireRole('student'), wrap((req, res) => {
  const b = req.body || {};
  const booking = B.createBooking(req.app.locals.db, { studentId: req.session.userId, roomId: Number(b.roomId), academicYear: b.academicYear, duration: b.duration });
  res.status(201).json({ booking });
}));
router.get('/mine', requireRole('student'), wrap((req, res) => {
  const db = req.app.locals.db; B.expireStale(db);
  res.json({ bookings: db.prepare(B.FULL + ' WHERE b.student_id=? ORDER BY b.id DESC').all(req.session.userId) });
}));
router.get('/manager', requireRole('manager'), wrap((req, res) => {
  const db = req.app.locals.db; B.expireStale(db);
  res.json({ bookings: db.prepare(B.FULL + ' WHERE h.manager_id=? ORDER BY b.id DESC').all(req.session.userId) });
}));
router.get('/:id', requireRole('student'), wrap((req, res) => {
  const db = req.app.locals.db; B.expireStale(db);
  const b = B.getBooking(db, req.params.id);
  if (!b || b.student_id !== req.session.userId) return res.status(404).json({ error: 'Booking not found.' });
  res.json({ booking: b });
}));
router.post('/:id/cancel', wrap((req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Please log in.' });
  const booking = B.cancelBooking(req.app.locals.db, { bookingId: Number(req.params.id), userId: req.session.userId, role: req.session.role });
  res.json({ booking });
}));
module.exports = router;
