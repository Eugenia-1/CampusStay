const crypto = require('crypto');
const { HttpError } = require('./errors');
const hash = (userId, code) =>
  crypto.createHash('sha256').update(`${userId}:${code}:${process.env.SESSION_SECRET || ''}`).digest('hex');

function issueOtp(db, userId) {
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  db.prepare('DELETE FROM email_verifications WHERE user_id=?').run(userId);
  db.prepare("INSERT INTO email_verifications (user_id, code_hash, expires_at) VALUES (?,?,datetime('now','+10 minutes'))")
    .run(userId, hash(userId, code));
  return code;
}
function checkOtp(db, userId, code) {
  const row = db.prepare("SELECT *, (expires_at <= datetime('now')) AS expired FROM email_verifications WHERE user_id=? ORDER BY id DESC LIMIT 1").get(userId);
  if (!row) throw new HttpError(400, 'No verification code found. Request a new one.');
  if (row.expired) throw new HttpError(400, 'Code expired. Request a new one.');
  if (row.attempts >= 5) throw new HttpError(429, 'Too many attempts. Request a new code.');
  db.prepare('UPDATE email_verifications SET attempts=attempts+1 WHERE id=?').run(row.id);
  const a = Buffer.from(row.code_hash), b = Buffer.from(hash(userId, String(code || '')));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new HttpError(400, 'Incorrect code.');
  db.prepare('DELETE FROM email_verifications WHERE user_id=?').run(userId);
  db.prepare('UPDATE users SET email_verified=1 WHERE id=?').run(userId);
}
module.exports = { issueOtp, checkOtp };
