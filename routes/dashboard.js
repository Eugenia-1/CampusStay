const router = require('express').Router();
const B = require('../services/booking');
const { requireRole, wrap } = require('../middleware/auth');

router.get('/student', requireRole('student'), wrap((req, res) => {
  const db = req.app.locals.db; B.expireStale(db);
  const user = db.prepare('SELECT id, full_name, email, phone, created_at FROM users WHERE id=?').get(req.session.userId);
  const bookings = db.prepare(B.FULL + ' WHERE b.student_id=? ORDER BY b.id DESC').all(user.id);
  res.json({ user, current: bookings.filter((b) => ['pending', 'confirmed'].includes(b.booking_status)), history: bookings });
}));
router.get('/manager', requireRole('manager'), wrap((req, res) => {
  const db = req.app.locals.db, id = req.session.userId; B.expireStale(db);
  const one = (sql) => db.prepare(sql).get(id);
  res.json({
    totalHostels: one('SELECT COUNT(*) n FROM hostels WHERE manager_id=?').n,
    totalRooms: one('SELECT COALESCE(SUM(r.total_rooms),0) n FROM rooms r JOIN hostels h ON h.id=r.hostel_id WHERE h.manager_id=?').n,
    availableRooms: one('SELECT COALESCE(SUM(r.available_rooms),0) n FROM rooms r JOIN hostels h ON h.id=r.hostel_id WHERE h.manager_id=?').n,
    totalBookings: one("SELECT COUNT(*) n FROM bookings b JOIN hostels h ON h.id=b.hostel_id WHERE h.manager_id=? AND b.booking_status != 'expired'").n,
    recentBookings: db.prepare(B.FULL + ' WHERE h.manager_id=? ORDER BY b.id DESC LIMIT 5').all(id),
  });
}));
module.exports = router;
