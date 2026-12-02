const router = require('express').Router();
const bcrypt = require('bcryptjs');
const V = require('../services/validate');
const { HttpError } = require('../services/errors');
const { issueOtp, checkOtp } = require('../services/otp');
const email = require('../services/email');
const { wrap, requireAuth } = require('../middleware/auth');

const publicUser = (u) => u && ({ id: u.id, role: u.role, fullName: u.full_name, email: u.email, phone: u.phone });

async function sendCode(db, user) {
  const code = issueOtp(db, user.id);
  try { await email.sendOtp(user.email, code); }
  catch (e) { console.error('OTP email failed:', e.message); throw new HttpError(502, 'Could not send the verification email. Check SMTP settings and use "Resend code".'); }
}

router.post('/register', wrap(async (req, res) => {
  const db = req.app.locals.db, b = req.body || {};
  const role = b.role === 'manager' ? 'manager' : 'student';
  const fullName = V.text(b.fullName, 'Full name', 2, 100), mail = V.email(b.email), phone = V.phone(b.phone, false);
  const hash = bcrypt.hashSync(V.password(b.password), 12);
  let user = db.prepare('SELECT * FROM users WHERE email=?').get(mail);
  if (user && user.email_verified) throw new HttpError(409, 'An account with this email already exists.');
  if (user) db.prepare('UPDATE users SET full_name=?, phone=?, password_hash=?, role=? WHERE id=?').run(fullName, phone, hash, role, user.id);
  else db.prepare('INSERT INTO users (role, full_name, email, phone, password_hash) VALUES (?,?,?,?,?)').run(role, fullName, mail, phone, hash);
  user = db.prepare('SELECT * FROM users WHERE email=?').get(mail);
  await sendCode(db, user);
  res.status(201).json({ message: 'Account created. Check your email for a 6-digit code.', email: mail });
}));

router.post('/resend-code', wrap(async (req, res) => {
  const db = req.app.locals.db;
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(V.email((req.body || {}).email));
  if (user && !user.email_verified) await sendCode(db, user);
  res.json({ message: 'If the account exists and is unverified, a new code was sent.' });
}));

router.post('/verify-email', wrap((req, res) => {
  const db = req.app.locals.db;
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(V.email((req.body || {}).email));
  if (!user) throw new HttpError(400, 'Incorrect code.');
  checkOtp(db, user.id, (req.body || {}).code);
  res.json({ message: 'Email verified. You can now log in.' });
}));

router.post('/login', wrap((req, res, next) => {
  const db = req.app.locals.db, b = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(V.email(b.email));
  if (!user || !bcrypt.compareSync(String(b.password || ''), user.password_hash)) throw new HttpError(401, 'Incorrect email or password.');
  if (!user.email_verified) throw new HttpError(403, 'Please verify your email first.');
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.userId = user.id; req.session.role = user.role;
    res.json({ user: publicUser(user) });
  });
}));

router.post('/logout', (req, res) => req.session.destroy(() => { res.clearCookie('cs.sid'); res.json({ message: 'Logged out.' }); }));

router.get('/me', (req, res) => {
  const u = req.session.userId && req.app.locals.db.prepare('SELECT * FROM users WHERE id=?').get(req.session.userId);
  res.json({ user: publicUser(u) || null });
});

router.put('/profile', requireAuth, wrap((req, res) => {
  const db = req.app.locals.db, b = req.body || {};
  db.prepare('UPDATE users SET full_name=?, phone=? WHERE id=?').run(V.text(b.fullName, 'Full name', 2, 100), V.phone(b.phone, false), req.session.userId);
  if (b.newPassword) {
    const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.session.userId);
    if (!bcrypt.compareSync(String(b.currentPassword || ''), u.password_hash)) throw new HttpError(400, 'Current password is incorrect.');
    db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(bcrypt.hashSync(V.password(b.newPassword), 12), u.id);
  }
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(req.session.userId)) });
}));
module.exports = router;
