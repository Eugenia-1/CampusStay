# Risk Register: CampusStay
Scale: Likelihood and Impact 1 (low) to 5 (high). Score = L x I. Update status every sprint.

| ID | Risk | L | I | Score | Mitigation | Owner | Status |
|---|---|---|---|---|---|---|---|
| R1 | A member is absent or does not contribute | 3 | 4 | 12 | Weekly stand-up, tasks visible on a board, commits reviewed by PM | [PM] | Open |
| R2 | Paystack test account or keys not working | 3 | 5 | 15 | Create account in week 1, test initialise early, keep documented sample responses | [Lead dev] | Open |
| R3 | SMTP emails go to spam or are blocked | 4 | 4 | 16 | Use a transactional provider or app password; test with several mailboxes; resend-code button | [Lead dev] | Open |
| R4 | Double booking from simultaneous requests | 2 | 5 | 10 | Atomic database update inside a transaction; automated test A1 | [Lead dev] | Mitigated |
| R5 | Duplicate or fraudulent payment confirmation | 2 | 5 | 10 | Idempotent processing, amount check, signature check; tests A6, A10 | [Tester] | Mitigated |
| R6 | Secrets committed to GitHub | 3 | 5 | 15 | `.env` in `.gitignore`, only `.env.example` committed, review before first push | [Lead dev] | Open |
| R7 | Merge conflicts and lost work | 3 | 3 | 9 | Feature branches, pull requests, small commits | [PM] | Open |
| R8 | Demo fails (internet, SMTP or Paystack down) | 3 | 5 | 15 | Rehearse twice, pre-verified accounts, recorded backup video, offline fallback of seeded data | [PM] | Open |
| R9 | Not enough testing time before Week 8 | 3 | 4 | 12 | Tester writes cases in week 3; code freeze at start of Week 7 | [Tester] | Open |
| R10 | Documentation does not match the finished system | 3 | 3 | 9 | Documentation lead reviews each sprint; final check against code in Week 7 | [Doc lead] | Open |
| R11 | Experimental `node:sqlite` changes between Node versions | 2 | 3 | 6 | Pin Node 22 in README; database access isolated in one module | [Lead dev] | Open |
| R12 | Data privacy (student emails and phones) | 2 | 4 | 8 | Hash passwords, validate input, no secrets or personal data in the repo | [Lead dev] | Open |
