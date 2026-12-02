require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');
const { openDb } = require('./database/database');
const paystack = require('./services/paystack');

function createApp(db) {
  const app = express();
  app.locals.db = db;
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb', verify: (req, _res, buf) => { req.rawBody = buf; } }));
  app.use(session({
    name: 'cs.sid', secret: process.env.SESSION_SECRET, resave: false, saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 7 * 24 * 3600 * 1000 },
  }));
  app.get('/api/config', (_req, res) => res.json({ paystackTestMode: paystack.isTestMode() }));
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/hostels', require('./routes/hostels'));
  app.use('/api', require('./routes/rooms'));
  app.use('/api/bookings', require('./routes/bookings'));
  app.use('/api/payments', require('./routes/payments'));
  app.use('/api/dashboard', require('./routes/dashboard'));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));
  app.use(express.static(path.join(__dirname, 'public')));
  app.use((err, _req, res, _next) => {
    if (!err.status) console.error(err);
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Something went wrong.' });
  });
  return app;
}
module.exports = { createApp };

if (require.main === module) {
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.startsWith('change-me')) {
    console.error('Set a strong SESSION_SECRET in .env (copy .env.example).'); process.exit(1);
  }
  const port = Number(process.env.PORT || 3000);
  createApp(openDb()).listen(port, () => console.log(`CampusStay running at http://localhost:${port}`));
}
