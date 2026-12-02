const crypto = require('crypto');
const { HttpError } = require('./errors');
const BASE = 'https://api.paystack.co';
const secret = () => {
  const k = process.env.PAYSTACK_SECRET_KEY;
  if (!k || k.includes('xxxx')) throw new HttpError(503, 'Payments are not configured. Set PAYSTACK_SECRET_KEY.');
  return k;
};
async function call(path, options = {}) {
  let res, json;
  try {
    res = await fetch(BASE + path, { ...options, headers: { Authorization: `Bearer ${secret()}`, 'Content-Type': 'application/json' } });
    json = await res.json();
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(502, 'Could not reach Paystack. Try again shortly.');
  }
  if (!res.ok || !json.status) throw new HttpError(502, 'Paystack error: ' + (json.message || res.status));
  return json.data;
}
exports.isTestMode = () => (process.env.PAYSTACK_SECRET_KEY || '').startsWith('sk_test_');
exports.initialize = ({ email, amountPesewas, reference, callbackUrl, metadata }) =>
  call('/transaction/initialize', { method: 'POST', body: JSON.stringify({ email, amount: amountPesewas, currency: 'GHS', reference, callback_url: callbackUrl, metadata }) });
exports.verify = (reference) => call('/transaction/verify/' + encodeURIComponent(reference));
exports.verifySignature = (rawBody, signature) => {
  if (!rawBody || !signature) return false;
  const expected = Buffer.from(crypto.createHmac('sha512', secret()).update(rawBody).digest('hex'));
  const given = Buffer.from(String(signature));
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
};
// Maps Paystack transaction status to our outcome; null = still in progress (no change).
exports.outcome = (status) => ({ success: 'success', failed: 'failed', abandoned: 'abandoned', reversed: 'failed' }[status] || null);
