const { HttpError } = require('./errors');
const bad = (m) => { throw new HttpError(400, m); };
exports.text = (v, label, min, max, required = true) => {
  v = typeof v === 'string' ? v.trim() : '';
  if (!v && !required) return '';
  if (v.length < min || v.length > max) bad(`${label} must be ${min}-${max} characters.`);
  return v;
};
exports.email = (v) => {
  v = typeof v === 'string' ? v.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || v.length > 160) bad('Enter a valid email address.');
  return v;
};
exports.phone = (v, required = true) => {
  v = typeof v === 'string' ? v.trim() : '';
  if (!v && !required) return '';
  if (!/^\+?[0-9 ]{7,16}$/.test(v)) bad('Enter a valid phone number.');
  return v;
};
exports.password = (v) => {
  if (typeof v !== 'string' || v.length < 8 || v.length > 100 || !/[A-Za-z]/.test(v) || !/[0-9]/.test(v))
    bad('Password must be at least 8 characters and contain a letter and a number.');
  return v;
};
exports.int = (v, label, min, max) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) bad(`${label} must be a whole number between ${min} and ${max}.`);
  return n;
};
exports.money = (v, label) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0 || n > 1000000) bad(`${label} must be a positive amount.`);
  return Math.round(n * 100) / 100;
};
