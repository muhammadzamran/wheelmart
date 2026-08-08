# WheelMart

**Buy. Sell. Drive.**

A vehicle marketplace web application for browsing, listing and managing vehicles,
built for **Qazi Motors**. It pairs a public storefront with a complete admin panel
covering vehicle listings, image galleries, inspection reports, customer messaging,
team management and admin accounts.

> Developed by **Muhammad Zamran** — powered by Qazi Motors.

---

## Table of Contents

- [Features](#features)
- [Technology Stack](#technology-stack)
- [Requirements](#requirements)
- [Installation](#installation)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Running Locally](#running-locally)
- [Admin Access](#admin-access)
- [Project Structure](#project-structure)
- [API Overview](#api-overview)
- [Email (SMTP)](#email-smtp)
- [Security Notes](#security-notes)
- [Testing](#testing)
- [Deployment](#deployment)
- [Credits](#credits)

---

## Features

### Public website

- **Home** — hero, featured vehicles, browse by type, testimonial slider
- **Vehicles** — search by name/brand/model, filter by category, pagination
- **Vehicle details** — image gallery with thumbnails, full-screen zoom viewer
  (mouse wheel, pinch, drag to pan), specification grid with icons,
  "About this Vehicle", feature tags, and the WheelMart Inspection Report
- **Send Us Message** — per-vehicle enquiry form; the enquiry is stored against
  the specific vehicle so the owner can see which listings attract interest
- **About** — company story, mission and vision, core values, team section
- **Contact** — contact form with validation, working hours, map, social links
- **WheelMart AI Assistant** — a floating assistant that answers questions and
  performs real actions (opening pages, filtering by category, scrolling to
  sections, opening the image viewer). Rules-based and entirely local —
  see [AI Assistant](#ai-assistant)
- **Loading screen** — branded splash shown while the page loads
- **Error pages** — custom 404 and 500

### Admin panel

| Section | Capabilities |
|---|---|
| **Dashboard** | Vehicle, featured, category and message counts; recent vehicles |
| **Vehicles** | Full CRUD, multi-image upload, cover image, reordering, availability toggle |
| **Categories** | Full CRUD, active/inactive, vehicle counts, delete protection |
| **Messages** | Status workflow, threaded replies, starring, search, date filters |
| **Enquiries** | Vehicle-linked leads, status workflow, threaded replies, search |
| **Testimonials** | Full CRUD, publish/hide, display ordering |
| **Team** | Full CRUD, profile photos, social links, ordering, active/inactive |
| **Roles** | Custom roles, activate/deactivate, delete protection |
| **Admin Users** | Full CRUD, role assignment, status, profile photo, last login |

### Vehicle data captured

Title, brand, model, year, price, category, fuel, transmission, engine,
engine capacity (cc), mileage, body type, colour, assembly type (Local/Imported),
country, city, registration year, registered-in province/state, description,
"About this Vehicle", features list, featured flag, availability (Available/Sold),
multiple images with a designated cover, and five inspection scores.

### WheelMart Inspection Report

Five categories — Exterior & Body, Engine/Transmission/Clutch,
Suspension/Steering, Interior, AC/Heater — each scored 0–100 by the admin.
The **Overall Rating** is derived from those five scores at read time and is
never stored, so the headline figure can never disagree with the bars beneath it.

---

## Technology Stack

**Frontend** — HTML5, CSS3 (custom design system with CSS variables, no framework),
vanilla JavaScript (ES2020+, no build step). Organised as `core/`, `components/`,
`pages/`, `admin/` and `data/` modules.

**Backend** — Node.js + Express 4.

**Database** — MySQL 8 (MariaDB compatible) via `mysql2`.

**Dependencies** — deliberately minimal:

| Package | Purpose |
|---|---|
| `express` | HTTP server and routing |
| `mysql2` | MySQL driver (parameterised queries) |
| `express-session` + `express-mysql-session` | Sessions stored in MySQL |
| `bcryptjs` | Password hashing |
| `helmet` | Security headers incl. Content Security Policy |
| `cors` | Frontend origin allowlist |
| `multer` | Image uploads |
| `express-rate-limit` | Brute-force and spam protection |
| `nodemailer` | Admin reply and notification email |
| `dotenv` | Environment configuration |
| `nodemon` (dev) | Auto-restart in development |

No frontend framework, bundler, CSS framework or icon library is used — icons are
inline SVG.

---

## Requirements

- **Node.js** 18 or newer
- **MySQL** 8 (or MariaDB 10.4+)
- npm

---

## Installation

```bash
git clone https://github.com/muhammadzamran/wheelmart.git
cd wheelmart
npm install
```

---

## Environment Variables

Copy the example file and fill in your own values:

```bash
cp .env.example .env
```

`.env` is gitignored and **must never be committed**.

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | no | `development` or `production` |
| `PORT` | no | HTTP port (default `3000`) |
| `DB_HOST` | yes | MySQL host |
| `DB_PORT` | no | MySQL port (default `3306`) |
| `DB_USER` | yes | MySQL user |
| `DB_PASSWORD` | yes | MySQL password |
| `DB_NAME` | yes | Database name (`wheelmart`) |
| `SESSION_SECRET` | yes | Long random string used to sign session cookies |
| `FRONTEND_ORIGIN` | no | Allowed CORS origin |
| `SMTP_HOST` | no | SMTP server — leave blank to disable email |
| `SMTP_PORT` | no | Usually `587` (STARTTLS) or `465` (TLS) |
| `SMTP_SECURE` | no | `true` for port 465 |
| `SMTP_USER` | no | SMTP username |
| `SMTP_PASSWORD` | no | SMTP password or app password |
| `SMTP_FROM_NAME` | no | Sender display name |
| `SMTP_FROM_EMAIL` | no | Sender address |
| `SMTP_NOTIFY_TO` | no | Where notifications go (defaults to `SMTP_FROM_EMAIL`) |
| `SMTP_SEND_ACK` | no | `true` to auto-acknowledge customers (off by default) |

Generate a strong session secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## Database Setup

Create the schema and seed the base data:

```bash
npm run db:init
```

Then apply the migrations:

```bash
npm run db:migrate
```

`db:migrate` is **idempotent** — running it repeatedly is safe. Statements that
are already applied are skipped and reported as "already present". All
migrations are additive; none drop tables or delete data.

### Tables

| Table | Purpose |
|---|---|
| `admins` | Admin accounts (hashed passwords, role, status, last login) |
| `roles` | Assignable role labels |
| `sessions` | Server-side session store |
| `categories` | Vehicle categories |
| `vehicles` | Vehicle listings and specifications |
| `vehicle_images` | Gallery images, ordering and cover flag |
| `vehicle_inspections` | Inspection scores (0–100 per category) |
| `vehicle_enquiries` | Per-vehicle customer enquiries |
| `contact_messages` | General contact-form messages |
| `conversation_replies` | Admin replies, shared by both inboxes |
| `team_members` | Team profiles shown on the About page |
| `testimonials` | Homepage testimonials |

---

## Running Locally

```bash
npm run dev     # development, auto-restarts on change
npm start       # production
```

Then open **http://localhost:3000**.

The Express server serves both the API and the static frontend, so no separate
frontend server is needed.

> Opening the HTML files directly from disk (`file://`) or through a separate
> static server will not work — API calls, sessions and uploads all require the
> Express server.

---

## Admin Access

The admin panel is at **`/login.html`**, and the dashboard at `/admin/index.html`.

`npm run db:init` creates one super admin account and prints its username and
temporary password to the console. **Change that password immediately** from
**Admin Users → Edit**, and never deploy with the default credentials.

Real credentials are not stored in this repository or in this document.

### Roles

Roles are **labels** that identify what each admin does. In this version
`super_admin` is the only privileged tier — it alone can manage Admin Users and
Roles. Other roles do not currently restrict access.

Built-in protections prevent lockout: the Super Admin role cannot be deleted or
deactivated, you cannot delete or deactivate your own account, the last active
super admin is protected, and a role still assigned to a user cannot be deleted.

---

## Project Structure

```
wheelmart/
├── database/
│   ├── migrations/          # Additive, idempotent SQL migrations
│   ├── schema.sql           # Full schema for fresh installs
│   ├── seed.sql             # Base seed data
│   ├── init.js              # npm run db:init
│   └── migrate.js           # npm run db:migrate
│
├── src/
│   ├── config/              # env + database pool
│   ├── controllers/         # Request handlers
│   ├── middleware/          # auth, validation, uploads, rate limiting
│   ├── models/              # SQL data access (parameterised)
│   ├── routes/              # Route definitions
│   ├── services/            # Shared logic (conversations, notifications)
│   ├── utils/               # Helpers (mailer, inspection, errors)
│   ├── app.js               # Express app assembly
│   └── server.js            # Entry point
│
├── public/
│   ├── admin/               # Admin panel pages
│   ├── assets/              # Logo, images, icons
│   ├── css/                 # Design system and page styles
│   ├── js/
│   │   ├── core/            # api, ui, utils, validation
│   │   ├── components/      # navbar, vehicle card, lightbox, assistant…
│   │   ├── pages/           # Public page scripts
│   │   ├── admin/           # Admin page scripts
│   │   └── data/            # Static data (locations, assistant intents)
│   └── *.html               # Public pages
│
├── uploads/                 # Uploaded images (gitignored, folders kept)
├── docs/                    # Planning and design documents
├── .env.example             # Placeholder configuration
└── package.json
```

---

## API Overview

All responses are JSON in the shape `{ status, data?, message? }`.

### Public

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/vehicles` | List active vehicles (`search`, `category`, `page`, `limit`) |
| `GET` | `/api/vehicles/featured` | Featured vehicles |
| `GET` | `/api/vehicles/:id` | Vehicle detail with images and inspection report |
| `GET` | `/api/categories` | Active categories |
| `GET` | `/api/testimonials` | Published testimonials |
| `GET` | `/api/team` | Active team members |
| `POST` | `/api/contact` | Submit a contact message |
| `POST` | `/api/enquiries` | Submit a vehicle enquiry (rate limited) |

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/login` | Sign in (rate limited) |
| `POST` | `/api/auth/logout` | Sign out |
| `GET` | `/api/auth/me` | Current session |

### Admin

Everything under `/api/admin/*` requires an authenticated session. Admin user
and role management additionally require `super_admin`.

| Area | Endpoints |
|---|---|
| Dashboard | `GET /stats` |
| Vehicles | `GET/POST/PUT/DELETE /vehicles`, `POST /vehicles/:id/images`, `PATCH /vehicles/:id/images/order`, `DELETE /vehicles/images/:imageId` |
| Categories | `GET/POST/PUT/DELETE /categories`, `PATCH /categories/:id/status` |
| Messages | `GET /messages`, `GET /messages/:id`, `PATCH /messages/:id/status`, `PATCH /messages/:id/star`, `POST /messages/:id/replies`, `PUT` and `DELETE /messages/replies/:replyId` |
| Enquiries | Same shape as Messages, under `/enquiries` |
| Testimonials | `GET/POST/PUT/DELETE /testimonials`, `PATCH /testimonials/order` |
| Team | `GET/POST/PUT/DELETE /team`, `PATCH /team/order`, `POST` and `DELETE /team/:id/photo` |
| Roles | `GET/POST/PUT/DELETE /roles`, `GET /roles/active`, `PATCH /roles/:id/status` |
| Admin users | `GET/POST/PUT/DELETE /users`, `PATCH /users/:id/status`, `POST` and `DELETE /users/:id/photo` |
| Email | `POST /smtp/test` |

---

## Email (SMTP)

Email is **optional**. With SMTP unconfigured the application works normally:
admin replies are still saved to the database and marked *pending*, and nothing
is blocked or lost.

When SMTP is configured, the app:

- emails the owner when a contact message or vehicle enquiry is submitted, with
  `Reply-To` set to the customer so replying goes straight to them
- sends admin replies from the Messages and Enquiries inboxes
- optionally sends a customer acknowledgement (`SMTP_SEND_ACK=true`, off by default)

Email delivery is fire-and-forget: a failure never prevents a visitor's
submission from succeeding or being saved. Each reply records its delivery state
as `pending`, `sent` or `failed`.

Use **Admin → Messages → Test email connection** to verify your settings. The
result reports success or failure only and never echoes any credential.

> For Gmail, use a **Google App Password**, not your account password.

---

## AI Assistant

The WheelMart AI Assistant is a **rules-based, simulated assistant**. It is not
connected to ChatGPT, Gemini or any external AI service, makes no external
network calls, and requires no API key. Everything runs locally in the browser.

Intents live in `public/js/data/assistant-intents.js`. To teach it new questions,
edit that file only — each intent is a set of keywords plus a reply and/or an
action. The chat interface never needs changing.

---

## Security Notes

- **Passwords** hashed with bcrypt (cost 12); plaintext passwords are never stored or logged
- **Sessions** stored server-side in MySQL, with `httpOnly` cookies, `sameSite=lax`, and the `secure` flag in production
- **SQL injection** — every query uses parameterised placeholders; sort columns are resolved from an allowlist, never interpolated
- **XSS** — user content is rendered via `textContent`, never `innerHTML`
- **Security headers** via Helmet, including a Content Security Policy
- **Rate limiting** on login and public enquiry submission
- **File uploads** validated by extension *and* MIME type, capped at 5 MB with randomised filenames to prevent path traversal and overwrites
- **Validation** on both client and server; the server never trusts client input
- **Secrets** live only in `.env`, which is gitignored. No credential appears in source, logs, error messages or API responses
- **Access control** — all `/api/admin/*` routes require a session; user and role management require `super_admin`. Deactivated accounts cannot sign in

### Before going live

1. Change the default admin password
2. Set a strong, unique `SESSION_SECRET`
3. Use a dedicated MySQL user with only the privileges it needs
4. Serve over HTTPS so the `secure` cookie flag applies
5. Keep `.env` out of version control

---

## Testing

The project has no automated test suite. It has been verified manually and
through scripted browser checks covering:

- All public and admin pages at 320px, 375px, 430px, 768px, 1024px and 1440px
- CRUD for vehicles, categories, testimonials, team, roles and admin users
- Image upload, replacement, deletion, cover assignment and file-type/size rejection
- Search, category filtering, pagination and featured listings
- Contact messages, vehicle enquiries and reply threading
- Authentication, session handling and lockout protections
- SQL injection and XSS probes
- Console errors, broken links, missing assets and horizontal overflow

Adding an automated suite (for example Jest plus Supertest) is a sensible next step.

---

## Deployment

Deployment configuration is not yet part of this repository. Three points need
addressing before hosting:

1. **Uploaded images** — files are written to `uploads/` on local disk. Hosts
   with ephemeral or read-only filesystems (such as Vercel's serverless runtime)
   will lose them. Persistent object storage is required in that case.
2. **MySQL** — production needs a reachable managed MySQL instance; the session
   store depends on it too.
3. **Environment variables** — all values from `.env` must be configured in the
   hosting platform. Never commit them.

---

## Credits

**Developed by Muhammad Zamran**
Powered by **Qazi Motors**

WheelMart — *Buy. Sell. Drive.*
