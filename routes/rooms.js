const router = require('express').Router();
const V = require('../services/validate');
const { HttpError } = require('../services/errors');
const { requireRole, wrap } = require('../middleware/auth');

function roomInput(b) {
  b = b || {};
  return {
    name: V.text(b.name, 'Room name', 1, 80), occupancy: V.int(b.occupancy, 'Occupancy', 1, 4),
    total: V.int(b.totalRooms, 'Number of rooms', 0, 500), description: V.text(b.description, 'Description', 0, 1000, false),
    facilities: V.text(b.facilities, 'Facilities', 0, 500, false),
    priceYear: V.money(b.priceYear, 'Academic-year price'), priceSemester: V.money(b.priceSemester, 'Semester price'),
  };
}
const activeCount = (db, roomId) => db.prepare("SELECT COUNT(*) c FROM bookings WHERE room_id=? AND booking_status IN ('pending','confirmed')").get(roomId).c;
function ownedRoom(db, roomId, managerId) {
  const r = db.prepare('SELECT r.*, h.manager_id FROM rooms r JOIN hostels h ON h.id=r.hostel_id WHERE r.id=?').get(roomId);
  if (!r) throw new HttpError(404, 'Room not found.');
  if (r.manager_id !== managerId) throw new HttpError(403, 'You can only manage rooms in your own hostels.');
  return r;
}

router.post('/hostels/:hostelId/rooms', requireRole('manager'), wrap((req, res) => {
  const db = req.app.locals.db;
  const h = db.prepare('SELECT * FROM hostels WHERE id=?').get(req.params.hostelId);
  if (!h) throw new HttpError(404, 'Hostel not found.');
  if (h.manager_id !== req.session.userId) throw new HttpError(403, 'You can only add rooms to your own hostels.');
  const v = roomInput(req.body);
  const r = db.prepare('INSERT INTO rooms (hostel_id,name,occupancy,total_rooms,available_rooms,description,facilities,price_year,price_semester) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(h.id, v.name, v.occupancy, v.total, v.total, v.description, v.facilities, v.priceYear, v.priceSemester);
  res.status(201).json({ id: Number(r.lastInsertRowid) });
}));
router.put('/rooms/:id', requireRole('manager'), wrap((req, res) => {
  const db = req.app.locals.db; ownedRoom(db, req.params.id, req.session.userId);
  const v = roomInput(req.body), active = activeCount(db, req.params.id);
  if (v.total < active) throw new HttpError(400, `${active} rooms are currently booked or on hold; total cannot be lower.`);
  db.prepare('UPDATE rooms SET name=?,occupancy=?,total_rooms=?,available_rooms=?,description=?,facilities=?,price_year=?,price_semester=? WHERE id=?')
    .run(v.name, v.occupancy, v.total, v.total - active, v.description, v.facilities, v.priceYear, v.priceSemester, req.params.id);
  res.json({ message: 'Room updated.' });
}));
router.delete('/rooms/:id', requireRole('manager'), wrap((req, res) => {
  const db = req.app.locals.db; ownedRoom(db, req.params.id, req.session.userId);
  if (db.prepare('SELECT 1 FROM bookings WHERE room_id=?').get(req.params.id)) throw new HttpError(409, 'This room has booking records. Set its number of rooms instead of deleting it.');
  db.prepare('DELETE FROM rooms WHERE id=?').run(req.params.id);
  res.json({ message: 'Room deleted.' });
}));
module.exports = router;
