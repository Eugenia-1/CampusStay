# Design Document: CampusStay

## 1. Architecture
Three-tier web app. **Presentation:** static HTML/CSS/vanilla JS in `public/`, calling a JSON REST API. **Application:** Express routes (`routes/`), middleware (`middleware/`) and services (`services/`). **Data:** SQLite file accessed through Node's built-in `node:sqlite`. External: Paystack API, SMTP server.

## 2. Folder structure
`server.js` app setup · `database/` schema and init · `routes/` auth, hostels, rooms, bookings, payments, dashboard · `middleware/` login and role checks · `services/` booking transactions, Paystack, email, OTP, validation · `public/` pages, CSS, JS, uploads · `tests/` automated tests · `docs/` this documentation.

## 3. Database design
Seven tables (see ER diagram): users, email_verifications, hostels, hostel_photos, rooms, bookings, payments. Foreign keys are enforced. CHECK constraints: occupancy 1-4, `available_rooms` between 0 and `total_rooms`, valid status values. A partial unique index on `(student_id, academic_year)` for pending/confirmed bookings enforces one active booking per year. Indexes exist on search and foreign-key columns.

## 4. REST API
| Area | Endpoints |
|---|---|
| Auth | POST `/api/auth/register`, `/resend-code`, `/verify-email`, `/login`, `/logout`; GET `/me`; PUT `/profile` |
| Hostels | GET `/api/hostels` (search), `/mine`, `/:id`; POST `/`; PUT/DELETE `/:id`; POST `/:id/photos`; DELETE `/:id/photos/:photoId` |
| Rooms | POST `/api/hostels/:hostelId/rooms`; PUT/DELETE `/api/rooms/:id` |
| Bookings | POST `/api/bookings`; GET `/mine`, `/manager`, `/:id`; POST `/:id/cancel` |
| Payments | POST `/api/payments/initialize`; GET `/verify`; POST `/webhook` |
| Dashboard | GET `/api/dashboard/student`, `/manager` |
| Config | GET `/api/config` (test-mode flag only) |

## 5. Key design decisions
1. **Double-booking prevention.** Booking creation runs inside `BEGIN IMMEDIATE`. It executes `UPDATE rooms SET available_rooms = available_rooms - 1 WHERE id=? AND available_rooms > 0` and aborts if no row changed. The check and the decrement are one atomic step, so the frontend is never trusted.
2. **Temporary hold.** An unpaid booking holds a room for 30 minutes (`expires_at`); expired holds are released on the next request.
3. **Idempotent payments.** `applyPayment` returns early when the payment is already `success`, so verify-redirect and webhook can both arrive safely. Amount and currency must match the stored payment.
4. **Webhook security.** HMAC-SHA512 of the raw request body, compared in constant time.
5. **Prices.** Stored separately per room (semester and year) and never derived from each other. Payments are sent to Paystack in pesewas.
6. **Authentication.** bcrypt (12 rounds), server-side sessions with HttpOnly, SameSite=Lax cookies, role middleware, and ownership checks on every manager action.
7. **OTP.** 6 digits, stored as a salted SHA-256 hash, expires in 10 minutes, 5 attempts.

## 6. Security summary
Parameterised SQL everywhere; input validation in `services/validate.js`; HTML escaping on the client; file-type and size limits on uploads; secrets only in `.env`; Paystack secret key never sent to the browser.

## 7. Known limitations
No automated refunds, password reset or rate limiting; sessions are in memory (reset on restart); no CSRF tokens (SameSite cookies and JSON-only API reduce the risk); `node:sqlite` is experimental in Node 22.
