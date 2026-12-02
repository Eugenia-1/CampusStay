# Test Plan and Results: CampusStay

## 1. Objectives and scope
Verify that the five core features meet the SRS, with emphasis on booking integrity and payment safety.
**Levels:** unit/service tests (automated), API tests (manual with a REST client), user-interface tests (manual on desktop and phone).
**Environment:** Node.js 22.13+, SQLite, Paystack **test** keys, SMTP test account.
**Entry criteria:** `npm install` succeeds and `.env` is configured. **Exit criteria:** all Must requirements pass; defects are logged.

## 2. Automated tests (`npm test`, file `tests/booking.test.js`)
Run with Node's built-in test runner against an in-memory SQLite database. Result of the run during development: **10 passed, 0 failed**.
| # | Test | Covers | Result |
|---|---|---|---|
| A1 | Two students cannot take the last room | FR-15 | Pass |
| A2 | Semester and year prices are used independently | FR-8, FR-14 | Pass |
| A3 | One active booking per student per academic year | FR-17 | Pass |
| A4 | Cancellation restores availability; another student cannot cancel it | FR-18, FR-9 | Pass |
| A5 | Expired holds release the room | FR-16 | Pass |
| A6 | Successful payment confirms once; repeat is ignored; wrong amount rejected | FR-21, FR-23 | Pass |
| A7 | Failed payment is recorded, hold kept | FR-21 | Pass |
| A8 | Cancelling a paid booking marks refund pending and frees the room | FR-18 | Pass |
| A9 | OTP accepts correct code, rejects wrong code | FR-2 | Pass |
| A10 | Webhook signature accepts valid, rejects invalid and tampered bodies | FR-22 | Pass |

> campusstay@1.0.0 test
> node --test tests/*.test.js

✔ prevents two students taking the last room (24.009ms)
✔ independent semester and year prices are used (6.761ms)
✔ one active booking per student per academic year (6.7582ms)✔ cancellation restores availability; others cannot cancel (9.5246ms)
✔ expired holds release rooms (7.767ms)
✔ payment success confirms once and is idempotent; wrong amount rejected (11.1726ms)
✔ failed payment keeps hold but records failure (6.3922ms)
✔ paid booking cancelled -> refund_pending and room restored (7.9869ms)
✔ OTP verifies, rejects wrong code (9.0725ms)
✔ Paystack webhook signature verification (3.2519ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 469.3463

## 3. Manual test cases
Fill the **Result** column (Pass/Fail), the **Tester** and the **Date** when you run each case. Do not mark a case as passed until you have run it.
| ID | Test | Steps | Expected | Covers | Result |
|---|---|---|---|---|---|
| M1 | Student registration | Register with valid details | Account created, OTP email received | Pass | |
| M2 | Weak password | Register with "abc" | Rejected with message | Fail | |
| M3 | OTP wrong/expired | Enter wrong code | Rejected | Pass | |
| M4 | Login before verification | Log in unverified | Blocked | Pass | |
| M5 | Login/logout | Log in then log out | Dashboard accessible, then redirected | Pass| |
| M6 | Role protection | Student opens manager dashboard / calls manager API | Access denied | Fail | |
| M7 | Create hostel with photos | Manager adds hostel and uploads image | Appears in search with photo | PAss| |
| M8 | Non-image upload | Upload a .pdf | Rejected | Fail | |
| M9 | Add rooms for all occupancies | Add rooms of 1, 2, 3, 4 | All saved with both prices | Pass | |
| M10 | Edit/delete room | Edit price, delete room with no bookings | Updated / removed | Pass| |
| M11 | Other manager's hostel | Manager B edits Manager A's hostel | 403 error | Fail | |
| M12 | Search by university, name, location | Run each search | Correct results | PAss | |
| M13 | Filter and sort | Price range, occupancy, availability, sort | Correct results | Pass | |
| M14 | Compare hostels | Select 2-3 and compare | Table shows data | Pass | |
| M15 | Booking shows correct price | Book semester, then year | Matches room prices | Pass | |
| M16 | Double booking | Two students book the last room | Second rejected | Pass| |
| M17 | Cancel booking | Cancel pending booking | Availability restored | pass | |
| M18 | Paystack test payment success | Pay with Paystack test card | Booking confirmed, email sent | Pass | |
| M19 | Paystack failed/abandoned payment | Use failing test card / close checkout | Booking stays pending, status recorded | Pass | |
| M20 | Duplicate verify | Reload callback URL twice | No duplicate processing | Pass | |
| M21 | Webhook | Send test event from Paystack dashboard | Accepted if signed; unsigned returns 401 | Pass| |
| M22 | Dashboard statistics | Compare numbers with database | Match | pass | |
| M23 | Persistence | Restart server | Data still present | Pass | |
| M24 | Mobile layout | Open on a phone | Usable, no sideways scrolling |Pass| |



## 4. Summary (complete before submission)
Executed: 24/ 24 manual, 10 / 10 automated. Passed: 19 Failed: 5 
