# CampusStay

University hostel discovery, comparison and booking platform for tertiary students in Ghana.
Stack (mandatory, unchanged): JavaScript, Node.js, Express.js, HTML/CSS/vanilla JS, SQLite, Nodemailer, Paystack.

## Features
Students: register, verify email (OTP by SMTP), log in/out, search by university / hostel name / location, filter by price, occupancy and availability, sort, compare 2-3 hostels, view photos/facilities/rooms, book one semester or a full academic year, pay with Paystack, view current bookings and history, cancel eligible bookings, edit profile.
Managers: register and verify, create/edit/delete hostels, upload photos, add many rooms per hostel (1-4 students per room), independent semester and academic-year prices, number of rooms available, view and cancel bookings on their own hostels, dashboard statistics from the database.

## Architecture
`server.js` (Express app) · `database/` (SQLite schema + init) · `routes/` (auth, hostels, rooms, bookings, payments, dashboard) · `middleware/` (auth, roles) · `services/` (booking transactions, Paystack, email, OTP, validation) · `public/` (HTML/CSS/vanilla JS) · `tests/`.
SQLite is accessed with Node's built-in `node:sqlite` module (Node >= 22.13, prints an "experimental" warning). Tables: users, email_verifications, hostels, hostel_photos, rooms, bookings, payments.

## Setup
1. Install Node.js 22.13 or newer.
2. `npm install`
3. `cp .env.example .env` and fill it in (see below).
4. `npm run init-db` (optional; the server also creates the database on start).
5. `npm start` then open http://localhost:3000
6. Tests: `npm test`

## SMTP
Set SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, MAIL_FROM. Gmail needs an app password; Brevo or Mailtrap also work. OTP codes are only emailed, never shown on screen.

## Paystack
1. Create a Paystack account and copy the **test secret key** (`sk_test_...`) from Settings > API Keys.
2. Put it in `PAYSTACK_SECRET_KEY`. Use `sk_live_...` for live; nothing else changes. The app shows a TEST MODE banner whenever a test key is used.
3. Webhook: in the Paystack dashboard set the webhook URL to `https://<your-public-host>/api/payments/webhook` (use a tunnel such as ngrok locally). Signatures (HMAC-SHA512 of the raw body) are verified.
4. Set `APP_BASE_URL` to your public URL so Paystack returns the student to `/booking.html`.
Flow: booking created (room held for BOOKING_HOLD_MINUTES) > `/api/payments/initialize` > Paystack checkout > redirect back > server calls Paystack verify > booking confirmed. The webhook does the same independently; a payment already marked successful is never processed twice, and the paid amount/currency must match the booking.

## How to use
Student: Register (role Student) > enter emailed code > log in > Find Hostels > open a hostel > pick duration and academic year > Book > Pay with Paystack.
Manager: Register (role Hostel manager) > verify > Manager dashboard > Add hostel > upload photos > Add room (choose occupancy 1-4, enter both prices separately, number of rooms).

## Booking integrity
Booking creation runs in a `BEGIN IMMEDIATE` SQLite transaction that atomically decrements `available_rooms` only if it is above zero, so two students cannot take the last room. Unpaid bookings hold a room for 30 minutes then expire and release it. Cancellation restores availability. One active booking per student per academic year (partial unique index). Paid bookings can be cancelled by students within CANCEL_WINDOW_DAYS; the booking is then marked `refund_pending` (refunds are not automated).

## Status (honest)
Implemented and tested (automated, `npm test`, 10 passing): double-booking prevention, semester/year pricing, one-booking-per-year rule, cancellation and availability restore, hold expiry, payment idempotency, amount-mismatch rejection, failed payment handling, OTP verify/reject, Paystack webhook signature check.
Implemented, NOT yet run end-to-end (needs `npm install`, which was not possible in the build environment, plus credentials): Express routes and the browser pages; SMTP email delivery; Paystack initialize/verify calls against the real API; live webhook delivery; photo upload; session login flow.
Not implemented: automated refunds, password reset, rate limiting, CSRF tokens (mitigated by SameSite=Lax cookies and JSON-only API), persistent session store (sessions reset on server restart; data in SQLite persists), HTTP-level automated tests.
