# UML Diagrams: CampusStay
(Diagrams are Mermaid; GitHub renders them. Export images with https://mermaid.live)

## 1. Use case diagram
```mermaid
flowchart LR
  V([Visitor]) --- UC1(Browse and search hostels)
  V --- UC2(Compare hostels)
  V --- UC3(Register and verify email)
  S([Student]) --- UC1
  S --- UC2
  S --- UC4(Book a room)
  S --- UC5(Pay with Paystack)
  S --- UC6(Cancel booking)
  S --- UC7(View bookings dashboard)
  M([Hostel manager]) --- UC8(Manage hostels and photos)
  M --- UC9(Manage rooms and prices)
  M --- UC10(View and cancel bookings)
  M --- UC11(View statistics)
  UC5 -.uses.- P([Paystack])
  UC3 -.uses.- E([SMTP server])
```

## 2. Entity-relationship / class diagram
```mermaid
erDiagram
  USERS ||--o{ HOSTELS : manages
  USERS ||--o{ BOOKINGS : makes
  USERS ||--o{ EMAIL_VERIFICATIONS : has
  HOSTELS ||--o{ ROOMS : contains
  HOSTELS ||--o{ HOSTEL_PHOTOS : has
  HOSTELS ||--o{ BOOKINGS : receives
  ROOMS ||--o{ BOOKINGS : reserved_in
  BOOKINGS ||--o{ PAYMENTS : paid_by
  USERS {
    int id PK
    string role
    string full_name
    string email UK
    string password_hash
    int email_verified
  }
  HOSTELS {
    int id PK
    int manager_id FK
    string name
    string university
    string location
    string address
  }
  ROOMS {
    int id PK
    int hostel_id FK
    string name
    int occupancy
    int total_rooms
    int available_rooms
    real price_year
    real price_semester
  }
  BOOKINGS {
    int id PK
    string reference UK
    int student_id FK
    int room_id FK
    string academic_year
    string duration
    real total_price
    string booking_status
    string payment_status
    string expires_at
  }
  PAYMENTS {
    int id PK
    int booking_id FK
    string reference UK
    int amount_pesewas
    string currency
    string status
    int is_test
  }
```

## 3. Sequence diagram: booking and payment
```mermaid
sequenceDiagram
  actor St as Student
  participant UI as Browser
  participant API as Express API
  participant DB as SQLite
  participant PS as Paystack
  St->>UI: Choose room, duration, year
  UI->>API: POST /api/bookings
  API->>DB: BEGIN IMMEDIATE; decrement room if available; insert booking
  DB-->>API: booking (pending, 30 min hold)
  UI->>API: POST /api/payments/initialize
  API->>PS: Initialize transaction (reference, amount)
  PS-->>API: authorization_url
  API-->>UI: authorization_url
  UI->>PS: Student pays on Paystack checkout
  PS-->>UI: Redirect to /booking.html?reference=...
  UI->>API: GET /api/payments/verify
  API->>PS: Verify transaction
  PS-->>API: status, amount, currency
  API->>DB: Confirm booking if amount matches (once only)
  API-->>UI: Booking confirmed
  PS->>API: POST /api/payments/webhook (signed backup)
```

## 4. State diagram: booking
```mermaid
stateDiagram-v2
  [*] --> Pending: student books (room held)
  Pending --> Confirmed: payment verified
  Pending --> Expired: 30 min hold ends
  Pending --> Cancelled: student or manager cancels
  Confirmed --> Cancelled: cancelled (room released, refund pending)
  Expired --> Confirmed: paid late and room still free
  Cancelled --> [*]
  Confirmed --> [*]
```

## 5. Component diagram
```mermaid
flowchart TB
  B[Browser: HTML, CSS, vanilla JS] --> R[Express routes]
  R --> M[Middleware: session, roles]
  R --> S[Services: booking, otp, validate]
  S --> D[(SQLite)]
  S --> PS[Paystack API]
  S --> SM[SMTP via Nodemailer]
```
