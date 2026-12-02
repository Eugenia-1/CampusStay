const nodemailer = require('nodemailer');
let transport;
function getTransport() {
  if (transport) return transport;
  if (process.env.EMAIL_TRANSPORT === 'json') transport = nodemailer.createTransport({ jsonTransport: true }); // tests only
  else {
    if (!process.env.SMTP_HOST) throw new Error('SMTP is not configured. Set SMTP_* variables in .env.');
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transport;
}
const send = (to, subject, text) =>
  getTransport().sendMail({ from: process.env.MAIL_FROM || 'CampusStay <no-reply@campusstay.local>', to, subject, text });
exports.sendOtp = (to, code) =>
  send(to, 'Your CampusStay verification code', `Your CampusStay verification code is ${code}. It expires in 10 minutes.\nIf you did not register, ignore this email.`);
exports.sendBookingConfirmation = (to, b) =>
  send(to, `CampusStay booking confirmed: ${b.reference}`,
    `Your booking ${b.reference} at ${b.hostel_name} (${b.room_name}) for ${b.academic_year} (${b.duration}) is confirmed.\nAmount paid: GHS ${b.total_price}.`);
