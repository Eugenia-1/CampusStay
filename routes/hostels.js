const router = require('express').Router();
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const V = require('../services/validate');
const { HttpError } = require('../services/errors');
const { requireRole, wrap } = require('../middleware/auth');

const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads');
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const upload = multer({
  storage: multer.diskStorage({ destination: UPLOAD_DIR, filename: (_q, f, cb) => cb(null, crypto.randomBytes(12).toString('hex') + EXT[f.mimetype]) }),
  limits: { fileSize: 3 * 1024 * 1024, files: 6 },
  fileFilter: (_q, f, cb) => (EXT[f.mimetype] ? cb(null, true) : cb(new HttpError(400, 'Only JPG, PNG or WebP images are allowed.'))),
});

function ownedHostel(db, id, managerId) {
  const h = db.prepare('SELECT * FROM hostels WHERE id=?').get(id);
  if (!h) throw new HttpError(404, 'Hostel not found.');
  if (h.manager_id !== managerId) throw new HttpError(403, 'You can only manage your own hostels.');
  return h;
}
function hostelInput(b) {
  b = b || {};
  return [V.text(b.name, 'Hostel name', 2, 120), V.text(b.university, 'University', 2, 120), V.text(b.location, 'Location', 2, 120),
    V.text(b.address, 'Address', 2, 250), V.text(b.description, 'Description', 0, 2000, false), V.phone(b.contactPhone),
    b.contactEmail ? V.email(b.contactEmail) : '', V.text(b.facilities, 'Facilities', 0, 500, false)];
}

// Public search: every filter is a real SQL condition.
router.get('/', wrap((req, res) => {
  const db = req.app.locals.db, q = req.query;
  const col = q.duration === 'semester' ? 'price_semester' : 'price_year';
  const on = [], onP = [], where = [], wP = [];
  const like = (s) => `%${String(s).trim()}%`;
  if (q.occupancy) { on.push('r.occupancy = ?'); onP.push(V.int(q.occupancy, 'Occupancy', 1, 4)); }
  if (q.minPrice) { on.push(`r.${col} >= ?`); onP.push(Number(q.minPrice) || 0); }
  if (q.maxPrice) { on.push(`r.${col} <= ?`); onP.push(Number(q.maxPrice) || 0); }
  if (q.available === '1' || q.available === 'true') on.push('r.available_rooms > 0');
  if (q.q) { where.push('(h.name LIKE ? OR h.university LIKE ? OR h.location LIKE ?)'); wP.push(like(q.q), like(q.q), like(q.q)); }
  if (q.university) { where.push('h.university LIKE ?'); wP.push(like(q.university)); }
  if (q.location) { where.push('(h.location LIKE ? OR h.address LIKE ?)'); wP.push(like(q.location), like(q.location)); }
  if (q.name) { where.push('h.name LIKE ?'); wP.push(like(q.name)); }
  const order = { price_asc: `COALESCE(MIN(r.${col}), 1e12) ASC`, price_desc: `COALESCE(MIN(r.${col}), -1) DESC` }[q.sort] || 'h.id DESC';
  const sql = `SELECT h.id, h.name, h.university, h.location, h.facilities,
      (SELECT filename FROM hostel_photos WHERE hostel_id=h.id ORDER BY id LIMIT 1) AS photo,
      COUNT(r.id) AS room_count, MIN(r.price_semester) AS min_semester, MIN(r.price_year) AS min_year,
      COALESCE(SUM(r.available_rooms),0) AS available_rooms, GROUP_CONCAT(DISTINCT r.occupancy) AS occupancies
    FROM hostels h LEFT JOIN rooms r ON r.hostel_id=h.id ${on.length ? 'AND ' + on.join(' AND ') : ''}
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    GROUP BY h.id ${on.length ? 'HAVING COUNT(r.id) > 0' : ''} ORDER BY ${order} LIMIT ${Math.min(Number(q.limit) || 50, 50)}`;
  res.json({ hostels: db.prepare(sql).all(...onP, ...wP) });
}));

router.get('/mine', requireRole('manager'), wrap((req, res) => {
  const db = req.app.locals.db;
  const hostels = db.prepare('SELECT * FROM hostels WHERE manager_id=? ORDER BY id DESC').all(req.session.userId);
  for (const h of hostels) {
    h.rooms = db.prepare('SELECT * FROM rooms WHERE hostel_id=? ORDER BY id').all(h.id);
    h.photos = db.prepare('SELECT * FROM hostel_photos WHERE hostel_id=?').all(h.id);
  }
  res.json({ hostels });
}));

router.get('/:id', wrap((req, res) => {
  const db = req.app.locals.db;
  const h = db.prepare('SELECT h.*, u.full_name AS manager_name FROM hostels h JOIN users u ON u.id=h.manager_id WHERE h.id=?').get(req.params.id);
  if (!h) throw new HttpError(404, 'Hostel not found.');
  h.photos = db.prepare('SELECT id, filename FROM hostel_photos WHERE hostel_id=?').all(h.id);
  h.rooms = db.prepare('SELECT * FROM rooms WHERE hostel_id=? ORDER BY occupancy, id').all(h.id);
  res.json({ hostel: h });
}));

router.post('/', requireRole('manager'), wrap((req, res) => {
  const db = req.app.locals.db, v = hostelInput(req.body);
  const r = db.prepare('INSERT INTO hostels (manager_id,name,university,location,address,description,contact_phone,contact_email,facilities) VALUES (?,?,?,?,?,?,?,?,?)').run(req.session.userId, ...v);
  res.status(201).json({ id: Number(r.lastInsertRowid) });
}));
router.put('/:id', requireRole('manager'), wrap((req, res) => {
  const db = req.app.locals.db; ownedHostel(db, req.params.id, req.session.userId);
  db.prepare('UPDATE hostels SET name=?,university=?,location=?,address=?,description=?,contact_phone=?,contact_email=?,facilities=? WHERE id=?').run(...hostelInput(req.body), req.params.id);
  res.json({ message: 'Hostel updated.' });
}));
router.delete('/:id', requireRole('manager'), wrap((req, res) => {
  const db = req.app.locals.db; ownedHostel(db, req.params.id, req.session.userId);
  if (db.prepare('SELECT 1 FROM bookings WHERE hostel_id=?').get(req.params.id)) throw new HttpError(409, 'This hostel has booking records and cannot be deleted.');
  const photos = db.prepare('SELECT filename FROM hostel_photos WHERE hostel_id=?').all(req.params.id);
  db.prepare('DELETE FROM hostels WHERE id=?').run(req.params.id);
  photos.forEach((p) => fs.unlink(path.join(UPLOAD_DIR, p.filename), () => {}));
  res.json({ message: 'Hostel deleted.' });
}));

router.post('/:id/photos', requireRole('manager'), (req, res, next) => {
  try { ownedHostel(req.app.locals.db, req.params.id, req.session.userId); } catch (e) { return next(e); }
  upload.array('photos', 6)(req, res, (err) => {
    if (err) return next(err.code === 'LIMIT_FILE_SIZE' ? new HttpError(400, 'Each photo must be 3 MB or less.') : err);
    const db = req.app.locals.db;
    (req.files || []).forEach((f) => db.prepare('INSERT INTO hostel_photos (hostel_id, filename) VALUES (?,?)').run(req.params.id, f.filename));
    res.status(201).json({ message: 'Photos uploaded.' });
  });
});
router.delete('/:id/photos/:photoId', requireRole('manager'), wrap((req, res) => {
  const db = req.app.locals.db; ownedHostel(db, req.params.id, req.session.userId);
  const p = db.prepare('SELECT * FROM hostel_photos WHERE id=? AND hostel_id=?').get(req.params.photoId, req.params.id);
  if (!p) throw new HttpError(404, 'Photo not found.');
  db.prepare('DELETE FROM hostel_photos WHERE id=?').run(p.id);
  fs.unlink(path.join(UPLOAD_DIR, p.filename), () => {});
  res.json({ message: 'Photo removed.' });
}));
module.exports = router;
