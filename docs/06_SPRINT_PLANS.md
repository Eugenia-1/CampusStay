# Sprint Plans and Team Roles
Adapt this plan so it matches what your team **actually** did each week; it must agree with your GitHub commit and issue history. Replace names in brackets.

## Role rotation (every 3 weeks)
| Weeks | Project manager | Lead developer | Tester | Documentation lead |
|---|---|---|---|---|
| 1-3 | Jusstice Bedzrah | Emmanuel Amoadu | David Ebiasah | Eugenia Mensah | Joshua Otu Okanta
| 4-6 | Emmanuel Amoadu | David Ebiasah | Eugenia Mensah | Joshua Otu Okanta | Bedzrah Justice
| 7-8 | Joshua Otu Okanta | Eugenia Mensah | Bedzrah Justice | Emmanuel Amoadu | David Ebiasah



## Sprint 1: Weeks 1-2: Foundations
Goal: agreed problem, requirements, design and a working skeleton.
- Choose problem, define 3-5 core features, write first SRS draft
- Create GitHub repo, branches, issue board, `.gitignore`, `.env.example`
- Draft UML (use case, ER) and database schema
- Create Paystack test account and SMTP test account
- Risk register v1
Done when: repo runs, schema initialises, SRS v0.5 reviewed.

## Sprint 2: Weeks 3-4: Accounts and listings
Goal: users and hostel data.
- Registration, email OTP, login/logout, roles
- Manager: hostel CRUD, photo upload, room CRUD with both prices
- Test cases written for auth and listings (M1-M11)
- Design document v1
Done when: a manager can publish a hostel with rooms.

## Sprint 3: Weeks 5-6: Search and booking
Goal: students can find and reserve rooms.
- Search, filters, sorting, compare page
- Booking creation, hold expiry, cancellation, one-per-year rule
- Automated tests for booking logic
- Student and manager dashboards
Done when: double booking is rejected in the automated test (A1).

## Sprint 4: Week 7: Payments, testing and freeze
Goal: working payment flow and a stable build.
- Paystack initialise, verify, webhook, duplicate protection
- Run all manual tests, log defects, fix
- Code freeze at the start of the week; update SRS, UML, design to match the code
- Risk register review
Done when: M18-M21 pass and the test summary is filled in.

## Sprint 5: Week 8: Delivery
Goal: submission.
- Final documents, README check on a clean machine
- Rehearse the 10-minute demo twice; record a backup video
- Each member writes their own one-page reflection
- Final push and tag `v1.0`

## Submission checklist
- [ ] GitHub repo with commits from every member
- [ ] SRS, UML, design document (`docs/01-03`)
- [ ] Test plan with results incl. automated test (`docs/04`, `npm test` output)
- [ ] Risk register and sprint plans (`docs/05-06`)
- [ ] 10-minute demo and slides (`docs/07`)
- [ ] Individual reflections (`docs/08` template, one per member)
