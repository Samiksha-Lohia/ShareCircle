# ShareCircle

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?style=flat-square&logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Google_Gemini-%40google%2Fgenai-4285F4?style=flat-square&logo=google&logoColor=white)

A community-scoped peer-to-peer lending and borrowing web application for college hostels and housing societies.

---

## Table of Contents

- [Introduction & Problem Statement](#introduction--problem-statement)
- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [Application Workflows](#application-workflows)
- [Database Design](#database-design)
- [Technology Stack](#technology-stack)
- [Project Folder Structure](#project-folder-structure)
- [API Documentation](#api-documentation)
- [Installation & Setup](#installation--setup)
- [Environment Variables](#environment-variables)
- [Future Improvements](#future-improvements)
- [Contributing](#contributing)
- [License](#license)

---

## Introduction & Problem Statement

In college hostels and housing societies, residents frequently need items for just a few days—such as a scientific calculator for an exam, a screwdriver set for furniture assembly, a badminton racket for an evening match, or a lab manual for a practical. Buying these items individually is expensive and wasteful, while informal group-chat requests often get buried, lack clear return dates, and offer no accountability.

**ShareCircle** solves this by creating a private, community-scoped lending library identified by a `communityCode` (e.g., `DEMO123`). Every listing, borrow request, multi-item kit, waiting queue, and trust review is isolated to that community and enforced on the server.

---

## Key Features

- **Community-Scoped Authentication**: Sign up and log in using JWT stored in `httpOnly` cookies. Users only see items, requests, and queues within their own `communityCode`.
- **Item Discovery & Management**: Debounced search (regex-escaped), category filtering across 6 categories, owner-only editing/soft-deletion, and live availability calculation (`Free today`, `Booked till <date>`, `Back after <date>`, `Overdue, not back yet`, or `Unavailable`).
- **Borrow Request Lifecycle & Locking**: Strict server-enforced state machine (`PENDING` → `APPROVED` → `BORROWED` → `RETURN_SENT` → `COMPLETED`, plus `REJECTED`, `CANCELLED`, and `DISPUTED`) protected by atomic `findOneAndUpdate` transitions and per-item `lockedUntil` locks to prevent double-booking without requiring MongoDB replica-set transactions.
- **Privacy by Default**: `passwordHash` is never returned. Contact details (`phone` and `email`) of another member are hidden until a borrow request is `APPROVED`.
- **Multi-Item Kit Cart**: Add multiple community items to a Kit Cart and send one request per item sharing a single `kitId`, with partial-success reporting so valid requests succeed even if individual items fail validation.
- **FIFO Waiting Queue with Timed Offers**: Join queues on taken items, see your live position (`#1`, `#2`), and receive timed offers (`OFFER_MINUTES`, default 2 minutes) when items become available—with automatic expiry promotion every 15 seconds and on reads.
- **Karma, Reviews & Trust Scores**: Automatic karma (`+10` to owner on completion, `+5` to borrower for on-time return in `Asia/Kolkata`), 1–5 star mutual reviews after `COMPLETED`, average ratings, and on-time return percentages.
- **AI Smart Kit Builder & Listing Autofill**: Powered by Google Gemini (`@google/genai`) with structured JSON schemas, a 10-second timeout, automatic fallback on transient `503`/`429` spikes, and graceful degradation (`"AI is unavailable right now"`) when no API key is configured.

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["React + Vite Client (Port 5173)"]
        UI["Pages: Browse, ItemDetail, ItemForm, Kit, Dashboard, Profile"]
        CTX["Contexts: AuthContext, CartContext, ToastContext"]
        AX["Axios Client (/api withCredentials)"]
        UI --> CTX --> AX
    end

    subgraph Server["Express API Server (Port 5000)"]
        MW["requireAuth Middleware (JWT httpOnly Cookie)"]
        RT["Thin Routes: auth, items, requests, cart, queues, reviews, ai"]
        SVC["Service Layer: auth, item, request, cart, queue, review, trust, ai"]
        UTIL["Helpers: date (Asia/Kolkata), availability, validators, constants"]
        CRON["15s Interval + Boot: processExpiredOffers()"]
        MW --> RT --> SVC --> UTIL
        CRON --> SVC
    end

    subgraph External["External Services"]
        DB[("MongoDB (Mongoose)")]
        AI["Google Gemini API (@google/genai)"]
    end

    AX -- "Vite Proxy (/api -> localhost:5000)" --> MW
    SVC --> DB
    SVC -- "Structured JSON (10s timeout)" --> AI
```

---

## Application Workflows

### 1. Borrow Request State Machine

Every status change passes through `transitionRequestStatus` in `server/services/requestService.js`. Invalid transitions return `409`; wrong-role attempts return `403`.

```mermaid
stateDiagram-v2
    [*] --> PENDING: Borrower creates request
    PENDING --> APPROVED: Owner approves (with item lock)
    PENDING --> REJECTED: Owner rejects
    PENDING --> CANCELLED: Borrower cancels
    APPROVED --> CANCELLED: Owner or Borrower cancels
    APPROVED --> BORROWED: Owner hands over (with item lock)
    BORROWED --> RETURN_SENT: Borrower marks returned
    BORROWED --> DISPUTED: Owner reports not returned (if overdue)
    RETURN_SENT --> COMPLETED: Owner confirms return (+Karma)
    RETURN_SENT --> DISPUTED: Owner reports problem
    DISPUTED --> COMPLETED: Owner marks resolved (+Karma)
```

### 2. End-to-End Borrow, Return & Waiting Queue Flow

```mermaid
sequenceDiagram
    actor Owner
    actor Borrower
    actor QueuedUser
    participant API as Express API
    participant DB as MongoDB

    Borrower->>API: POST /api/requests (itemId, startDate, endDate)
    API->>DB: Create Request (status=PENDING, isPending=true)
    Note over Borrower,Owner: Phone & email remain hidden while PENDING

    Owner->>API: PATCH /api/requests/:id/status (APPROVED)
    API->>DB: Acquire Item.lockedUntil (10s) & check date overlaps
    API->>DB: Update status=APPROVED, isPending=false
    Note over Borrower,Owner: Both parties now see each other's phone & email

    Owner->>API: PATCH /api/requests/:id/status (BORROWED)
    API->>DB: Acquire Item.lockedUntil & set status=BORROWED

    QueuedUser->>API: POST /api/items/:id/queue
    API->>DB: Create QueueEntry (status=WAITING, isOpen=true)
    API-->>QueuedUser: 201 Created (position #1)

    Borrower->>API: PATCH /api/requests/:id/status (RETURN_SENT)
    API->>DB: Set status=RETURN_SENT, returnedAt=now

    Owner->>API: PATCH /api/requests/:id/status (COMPLETED)
    API->>DB: Set status=COMPLETED & award Karma (+10 Owner, +5 on-time Borrower)
    API->>DB: offerNext(itemId) -> promote #1 WAITING to OFFERED
```

### 3. AI Smart Kit Builder Flow

```mermaid
sequenceDiagram
    actor User
    participant KitUI as Kit Page (React)
    participant API as POST /api/ai/kit
    participant DB as MongoDB
    participant Gemini as Gemini API

    User->>KitUI: Enter need (e.g. "I have a physics practical tomorrow")
    KitUI->>API: POST /api/ai/kit { prompt }
    API->>DB: Load up to 100 active community items (excluding user's own)
    API->>Gemini: Send prompt + catalog (id, name, category, description)
    Gemini-->>API: Structured JSON { matches: [{ itemId, reason }], missing: [] }
    API->>API: Filter out unknown/duplicate itemIds
    API->>DB: Attach live availability via getAvailability()
    API-->>KitUI: Return { matches, missing }
    User->>KitUI: Click "Add to kit" on desired matches (POST /api/cart)
```

---

## Database Design

```mermaid
erDiagram
    User ||--o{ Item : owns
    User ||--o{ Request : borrows_or_lends
    User ||--o{ CartItem : saves_to_kit
    User ||--o{ QueueEntry : joins_queue
    User ||--o{ Review : writes_or_receives
    Item ||--o{ Request : requested_in
    Item ||--o{ CartItem : added_to
    Item ||--o{ QueueEntry : queued_for
    Request ||--o{ Review : reviewed_in

    User {
        ObjectId _id
        string name
        string email
        string passwordHash
        string phone
        string communityCode
        number karma
    }

    Item {
        ObjectId _id
        ObjectId ownerId
        string communityCode
        string name
        string category
        string description
        string condition
        string imageUrl
        string location
        number maxDays
        boolean isActive
        date lockedUntil
    }

    Request {
        ObjectId _id
        ObjectId itemId
        ObjectId ownerId
        ObjectId borrowerId
        string communityCode
        ObjectId kitId
        string startDate
        string endDate
        string status
        date returnedAt
        boolean isPending
    }

    CartItem {
        ObjectId _id
        ObjectId userId
        ObjectId itemId
        string communityCode
    }

    QueueEntry {
        ObjectId _id
        ObjectId itemId
        ObjectId userId
        string communityCode
        string status
        date joinedAt
        date offerExpiresAt
        boolean isOpen
        string reason
    }

    Review {
        ObjectId _id
        ObjectId requestId
        ObjectId reviewerId
        ObjectId revieweeId
        string communityCode
        number stars
        string comment
    }
```

---

## Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19 + Vite 6 | Fast SPA with Vite `/api` proxy to port `5000` |
| **Routing & HTTP** | React Router 7 + Axios | Client-side protected routes and `withCredentials` API calls |
| **Styling & Icons** | Tailwind CSS 4 + `lucide-react` | Custom `@theme` design tokens (`#0F766E` teal, `#FAF8F4` warm off-white, Bricolage Grotesque & Inter) and crisp SVG icons |
| **Backend** | Node.js + Express 4 | REST API with thin routes, service layer, and centralized error handling |
| **Database** | MongoDB + Mongoose 8 | Schema validation, partial unique indexes, and atomic `findOneAndUpdate` |
| **Auth** | `jsonwebtoken` + `bcryptjs` | Password hashing and JWT stored in `httpOnly` cookies |
| **AI** | `@google/genai` | Structured JSON output for Smart Kit Builder and Listing Autofill |
| **Dev Tooling** | `concurrently` | Runs server (`node --watch`) and client (`vite`) together via `npm run dev` |

---

## Project Folder Structure

```text
├── package.json                  # Root scripts: dev, install:all, seed
├── README.md
├── client/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js            # Vite + Tailwind v4 + /api proxy -> :5000
│   └── src/
│       ├── api/client.js         # Axios instance & error extractor
│       ├── components/
│       │   ├── ui/               # Avatar, Badge, Button, Card, EmptyState, Input, Modal, PageHeader, Select, Skeleton, Textarea
│       │   ├── ItemImage.jsx     # Image with broken/missing placeholder
│       │   ├── Navbar.jsx        # Desktop header + mobile bottom tab bar + Kit badge
│       │   └── ProtectedRoute.jsx
│       ├── context/              # AuthContext, CartContext, ToastContext
│       ├── pages/                # Browse, Dashboard, ItemDetail, ItemForm, Kit, Login, Profile, Signup
│       ├── utils/                # constants.js, date.js (Asia/Kolkata)
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
└── server/
    ├── .env.example              # Environment variable template
    ├── index.js                  # Express app, routes, 15s queue expiry interval
    ├── package.json
    ├── seed.js                   # Resets & seeds DEMO123 (requires DB name "sharecircle")
    ├── middleware/
    │   └── auth.js               # Reads JWT cookie into req.user
    ├── models/                   # User, Item, Request, CartItem, QueueEntry, Review
    ├── routes/                   # auth, items, requests, cart, queues, reviews, ai
    ├── services/                 # authService, itemService, requestService, cartService, queueService, reviewService, trustService, ai
    └── utils/                    # availability.js, constants.js, date.js, validators.js
```

---

## API Documentation

All protected endpoints require a valid `token` `httpOnly` cookie and scope every query to `req.user.communityCode`. Errors return JSON `{ "message": "..." }`.

<details>
<summary><strong>Auth Endpoints (<code>/api/auth</code>)</strong></summary>

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/signup` | Public | Register a new user (`name`, `email`, `password` >= 6, 10-digit `phone`, `communityCode`). Duplicate email returns `409`. |
| `POST` | `/api/auth/login` | Public | Authenticate user and set `httpOnly` JWT cookie. |
| `POST` | `/api/auth/logout` | Public | Clear JWT cookie. |
| `GET` | `/api/auth/me` | Required | Return current authenticated user (without `passwordHash`). |

</details>

<details>
<summary><strong>Item Endpoints (<code>/api/items</code>)</strong></summary>

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/items?search=&category=` | Required | List active items in user's community with live `availability`, `ownerTrust`, and `completedShares`. |
| `GET` | `/api/items/mine` | Required | List active items owned by the logged-in user. |
| `GET` | `/api/items/:id` | Required | Get single active item in user's community (`404` across communities, `400` on invalid ID). |
| `POST` | `/api/items` | Required | Create a new item (`name`, `category`, `condition` required; `maxDays` default `7`). |
| `PATCH` | `/api/items/:id` | Owner | Update whitelisted fields (`name`, `category`, `description`, `condition`, `imageUrl`, `location`, `maxDays`). |
| `DELETE` | `/api/items/:id` | Owner | Soft-delete item (`isActive = false`). Blocked (`409`) if `BORROWED`, `RETURN_SENT`, or `DISPUTED`. |

</details>

<details>
<summary><strong>Borrow Request Endpoints (<code>/api/requests</code>)</strong></summary>

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/requests` | Required | Create `PENDING` request (`itemId`, `startDate`, `endDate`, `message`). Enforces `maxDays`, no overdue loans, and queue reservation. |
| `GET` | `/api/requests/incoming` | Required | List requests for items owned by the user (includes `borrowerTrust`). |
| `GET` | `/api/requests/mine` | Required | List requests created by the user as borrower. |
| `PATCH` | `/api/requests/:id/status` | Party | Transition status (`APPROVED`, `REJECTED`, `CANCELLED`, `BORROWED`, `RETURN_SENT`, `COMPLETED`, `DISPUTED`). |

</details>

<details>
<summary><strong>Kit Cart Endpoints (<code>/api/cart</code>)</strong></summary>

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/cart` | Required | List items in user's Kit Cart with live availability. |
| `POST` | `/api/cart` | Required | Add a non-owned, active, same-community item to cart (`{ itemId }`). |
| `DELETE` | `/api/cart/:itemId` | Required | Remove an item from cart. |
| `POST` | `/api/cart/send` | Required | Send one `Request` per cart item sharing a `kitId`; supports partial success (`[{ itemId, name, ok, message }]`). |

</details>

<details>
<summary><strong>Waiting Queue Endpoints (<code>/api/items/:id/queue</code> &amp; <code>/api/queues</code>)</strong></summary>

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/items/:id/queue` | Required | Join queue for a taken item; returns position (`409` if already queued or item is free). |
| `DELETE` | `/api/items/:id/queue` | Required | Leave queue; promotes next waiting user if leaving an `OFFERED` slot. |
| `GET` | `/api/queues/mine` | Required | List user's queue entries with positions and offer expiration timestamps. |
| `POST` | `/api/queues/:id/accept` | Offered | Accept live offer with `{ startDate, endDate, message }` to create a `PENDING` request. |
| `POST` | `/api/queues/:id/decline` | Offered | Decline live offer and promote the next waiting user. |

</details>

<details>
<summary><strong>Review &amp; AI Endpoints (<code>/api/reviews</code> &amp; <code>/api/ai</code>)</strong></summary>

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/reviews` | Party | Submit 1–5 star review + optional comment after `COMPLETED` (`409` on duplicate). |
| `GET` | `/api/reviews/mine` | Required | Get user's trust summary (`averageRating`, `completedLoans`, `onTimeReturnPct`, `isNew`) and received reviews. |
| `POST` | `/api/ai/kit` | Required | Match `{ prompt }` against up to 100 active community items (excluding own) via Gemini structured JSON. |
| `POST` | `/api/ai/listing` | Required | Suggest `{ category, description }` from item `{ name }` via Gemini structured JSON. |

</details>

---

## Installation & Setup

### Prerequisites
- **Node.js** (v20+ recommended) and **npm**
- **MongoDB** (local instance or MongoDB Atlas cluster)
- **Google Gemini API Key** *(optional — required only for AI features)*

### Steps

1. **Install all dependencies** (root, server, and client):
   ```bash
   npm run install:all
   ```

2. **Create `server/.env`** from the example file:
   ```bash
   cp server/.env.example server/.env
   ```
   Update `server/.env` with your MongoDB connection string, JWT secret, and optional Gemini API key.

3. **Seed demo data** *(optional, recommended for quick testing)*:
   > Note: `seed.js` resets all collections and refuses to run unless the database name in `MONGO_URI` is `sharecircle`.
   ```bash
   npm run seed
   ```
   This creates community **`DEMO123`** with 10 items, sample requests, reviews, a queue entry, and 4 accounts (password: `demo123`):
   - `aman@demo.com` (owner of Badminton Racket, Calculator, Physics Lab Manual)
   - `riya@demo.com` (owner of Cordless Screwdriver Set, USB-C to HDMI Adapter, Vernier Caliper)
   - `sara@demo.com` (owner of Football, Power Bank; queued `#1` on Riya's Screwdriver)
   - `dev@demo.com` (owner of CLRS Book, Camping Lantern; has 1 overdue loan)

4. **Start development servers**:
   ```bash
   npm run dev
   ```
   - **Frontend**: `http://localhost:5173`
   - **Backend**: `http://localhost:5000`

---

## Environment Variables

Configure these in `server/.env` (see `server/.env.example`):

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `5000` | Port for the Express API server |
| `MONGO_URI` | Yes | — | MongoDB connection URI (must use `/sharecircle` database for `npm run seed`) |
| `JWT_SECRET` | Yes | — | Secret key used to sign JWT authentication cookies |
| `OFFER_MINUTES` | No | `2` | Minutes before a queue `OFFERED` slot expires |
| `GEMINI_API_KEY` | No | — | Google Gemini API key; if omitted, AI routes return `503` gracefully |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Gemini model ID used by `server/services/ai.js` |

---

## Future Improvements

- Image file uploads (e.g., cloud object storage) in addition to photo URLs.
- Real-time notifications (WebSockets or email/push alerts) when a queue offer becomes active or a request is approved.
- User profile editing and password reset flow.
- Paginated browse and dashboard lists for larger communities.

---

## Contributing

1. Fork the repository and create a feature branch (`git checkout -b feature/your-feature`).
2. Follow the existing project structure: keep Express routes thin and place validation/business logic in `server/services/`.
3. Verify the client builds cleanly (`npm --prefix client run build`) before opening a pull request.

---

## License

This project is open source and available under the [MIT License](https://opensource.org/licenses/MIT).
