# Software Requirements Specification: CampusStay
Version 1.0 · Team: [team name] · Members: [names]

## 1. Introduction
**Purpose.** CampusStay is a web system for finding, comparing and booking university hostel rooms in Ghana.
**Problem.** Students travel between hostels, phone agents and visit properties only to find rooms taken. Hostel managers have no simple way to advertise rooms and track bookings.
**Scope.** Five core features: (1) accounts with email verification, (2) hostel and room management, (3) hostel search, filter and comparison, (4) booking with double-booking protection, (5) online payment.
**External services.** Paystack (payments, test mode for development) and an SMTP server (verification and confirmation emails).
**Out of scope.** Automated refunds, password reset, in-app chat, reviews and ratings, mobile native apps.

## 2. Users
| User | Description |
|---|---|
| Student | Searches hostels, books and pays for a room, manages own bookings |
| Hostel manager | Lists hostels and rooms, sets prices, manages bookings for own hostels |
| Visitor | Browses hostels without an account |

## 3. Functional requirements
| ID | Requirement | Priority |
|---|---|---|
| FR-1 | A visitor can register as a student or manager with name, email, phone and password. | Must |
| FR-2 | The system emails a 6-digit OTP (valid 10 minutes, 5 attempts); the account works only after verification. | Must |
| FR-3 | Users can log in and log out; passwords are stored hashed (bcrypt). | Must |
| FR-4 | Users can update their name, phone and password. | Should |
| FR-5 | A manager can create, edit and delete hostels (name, university, location, address, description, contacts, facilities). | Must |
| FR-6 | A manager can upload and remove hostel photos (JPG/PNG/WebP, max 3 MB). | Must |
| FR-7 | A manager can add many rooms to a hostel with occupancy 1, 2, 3 or 4, number of rooms, description and facilities. | Must |
| FR-8 | Each room has independent semester and academic-year prices in GH₵. | Must |
| FR-9 | A manager can only change their own hostels, rooms and bookings. | Must |
| FR-10 | Anyone can search hostels by university, hostel name and location. | Must |
| FR-11 | Results can be filtered by price, occupancy and availability, and sorted by price. | Must |
| FR-12 | A user can compare 2-3 hostels side by side. | Should |
| FR-13 | The hostel page shows photos, description, facilities, contacts and rooms with availability. | Must |
| FR-14 | A student can book a room for one semester or a full academic year; the system shows the correct price. | Must |
| FR-15 | The system never allocates more rooms than are available, even for simultaneous requests. | Must |
| FR-16 | An unpaid booking holds the room for 30 minutes, then expires and releases the room. | Must |
| FR-17 | A student may hold one active booking per academic year. | Must |
| FR-18 | A student can cancel an eligible booking; the room becomes available again. | Must |
| FR-19 | A manager can view and cancel bookings for their hostels. | Should |
| FR-20 | The student pays through Paystack checkout; the server initialises the transaction with a unique reference. | Must |
| FR-21 | The server verifies each payment with Paystack's verify API and checks amount and currency before confirming. | Must |
| FR-22 | The Paystack webhook is accepted only if its HMAC-SHA512 signature is valid. | Should |
| FR-23 | A payment is never processed twice. | Must |
| FR-24 | The student receives a confirmation email after a successful payment. | Should |
| FR-25 | Dashboards show statistics and bookings read from the database (manager: hostels, rooms, available rooms, bookings; student: current and past bookings). | Must |

## 4. Non-functional requirements
| ID | Requirement |
|---|---|
| NFR-1 Security | Parameterised SQL, server-side validation, role checks, ownership checks, secrets in environment variables only. |
| NFR-2 Usability | Pages work on phones, tablets and desktops. |
| NFR-3 Reliability | Booking and payment updates run in database transactions; data persists across restarts. |
| NFR-4 Performance | Search and booking respond within 2 seconds under normal load (demo scale). |
| NFR-5 Portability | Runs with `npm install` and `npm start` on Node.js 22.13+. |
| NFR-6 Clarity | Test-mode payments are clearly labelled as test transactions. |

## 5. Constraints and assumptions
Node.js, Express, SQLite, HTML/CSS/vanilla JS. Prices are in Ghana cedis (GHS). Paystack and SMTP credentials are supplied by the team. Refunds are handled manually by the manager.

## 6. Traceability
Each FR maps to tests in `04_TEST_PLAN.md` (column "Covers").
