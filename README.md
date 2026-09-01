# 🛒 67Croissants — Supermarket E-Commerce Platform

Fresh groceries. Delivered simply.

67Croissants is a complete, production-ready supermarket e-commerce application built
with the **Next.js App Router**. It ships with a full customer storefront, a
personal account area, and a separate admin panel — all backed by a real
PostgreSQL database via Prisma.

![stack](https://img.shields.io/badge/Next.js-14-black) ![stack](https://img.shields.io/badge/TypeScript-5-blue) ![stack](https://img.shields.io/badge/Prisma-5-2D3748) ![stack](https://img.shields.io/badge/PostgreSQL-16-336791) ![stack](https://img.shields.io/badge/Tailwind-3-06B6D4)

---

## ✨ Features

### Customer storefront
- **Homepage** — hero, category grid, live offer banners, "popular" and
  "featured" product rows, farm-fresh banner, trust section.
- **Shop** — full catalog with server-side **search**, **pagination-free**
  browsing, and **filtering**: category, price range, rating, discount, in-stock.
  Sorting (featured, price, name, newest). Works on desktop and a mobile filter
  drawer.
- **Product details** — image, price with discount % (computed from MRP),
  quantity stepper, add-to-cart, wishlist, nutrition/fees panel, and related
  products.
- **Categories** — browse by category.
- **Cart** — slide-out mini cart drawer + full cart page, quantity controls,
  persistence (localStorage + server sync for signed-in users), correct totals.
- **Wishlist** — add/remove, move to cart.
- **Checkout** — 4-step wizard: Address → Delivery → Review → Payment. Supports
  saved/new addresses, standard/express/scheduled delivery with slots, coupon
  codes, live subtotal/discount/delivery(/free ≥ ₹499)/tax/total, and a **demo
  payment** (UPI / Card / COD).
- **Orders** — order history, order detail, and an animated **tracking
  timeline** that reflects admin status updates in real time.

### Customer account
- Overview (stats + recent orders), address book (CRUD + set default), and
  profile/password/notification settings.

### Admin panel (`/admin`)
- **Dashboard** — revenue/order metrics, 7-day revenue chart, orders-by-status
  donut, top products bar chart, low-stock alerts, recent orders table.
- **Products** — searchable table, create/edit form (price/MRP/discount, stock,
  SKU, feature flags), delete.
- **Categories**, **Inventory** (low-stock aware), **Orders** (status filter,
  advance through fulfilment, assign delivery agent), **Customers**,
  **Coupons** (percent/fixed, min order, cap, usage limit, expiry),
  **Offers**, **Delivery** queue, **Reports** (12-month revenue trend), and
  **Settings**.

### Cross-cutting
- **Authentication** with HTTP-only, signed JWT cookies (jose) + bcrypt password
  hashing.
- **Role-based authorization** enforced **server-side**: admin routes redirect
  non-admins; admin APIs return `403` for customers.
- Atomic stock decrement in a Prisma transaction at checkout.
- Fully **responsive** — mobile, tablet, desktop, large screens.
- Loading / error / not-found states, empty states, toasts.

---

## 🧱 Tech Stack

| Layer      | Choice                                   |
|------------|------------------------------------------|
| Framework  | Next.js 14 (App Router, RSC)             |
| Language   | TypeScript                               |
| Styling    | Tailwind CSS + shadcn-style UI primitives|
| Database   | PostgreSQL 16                            |
| ORM        | Prisma 5                                 |
| State      | Zustand (persisted)                      |
| Auth       | jose (JWT cookie sessions) + bcryptjs     |
| Forms      | React Hook Form-style + Zod validation   |
| Charts     | Recharts                                 |
| Toasts     | sonner                                   |
| Animation  | framer-motion                            |

---

## 🗂 Architecture

```
app/
├─ (customer)/          → storefront + account (route group, shared navbar/footer)
│  ├─ page.tsx          → homepage
│  ├─ shop/ search/ categories/ category/[slug]/
│  ├─ product/[slug]/ cart/ wishlist/
│  ├─ checkout/ (+success), orders/ (+[id]), account/ (+addresses, settings)
│  └─ login/ register/ about/ contact/
├─ admin/               → admin panel (own sidebar layout, protected)
│  ├─ page.tsx          → dashboard (charts)
│  ├─ products/ categories/ inventory/ orders(+[id])/ customers/
│  └─ coupons/ offers/ delivery/ reports/ settings/
├─ api/                 → route handlers (auth, cart, addresses, orders,
│                          checkout, coupons, wishlist, account, admin/*)
└─ layout.tsx / globals.css

components/
├─ ui/                  → button, input, card, dialog, sheet, badge, switch…
├─ layout/              → navbar, footer, mobile/bottom nav, category nav
├─ products/            → product-card, product-actions, product-image, price…
├─ shop/ cart/ orders/ checkout/ home/ account/ admin/  → feature components

lib/
├─ db.ts                → cached Prisma client
├─ auth.ts              → session create/get/delete + requireAuth/requireAdmin
├─ utils.ts             → currency/date/discount/slug helpers
├─ order-status.ts      → status flow, labels, badges
├─ validation/          → Zod schemas (product, cart, checkout, coupon, offer…)
└─ services/            → products, orders (checkout logic), payment (demo), admin

prisma/
├─ schema.prisma        → data model (19 tables)
├─ migrations/          → initial migration
└─ seed.ts              → realistic dataset & demo users

store/                  → Zustand stores (cart, wishlist, ui)
types/                  → shared types
```

---

## 📋 Prerequisites

- **Node.js** 20+
- **PostgreSQL** 16 (a `postgresql-16` install; see local setup below)
- npm

---

## 🔧 Local Development (recommended setup)

This repo ships with a **user-owned local PostgreSQL cluster** configured at
`.pgdata/` (gitignored) running on **port 5433**. You don't need root/sudo — the
dev cluster is managed by your own OS user with `trust` auth.

### 1. Clone & install

```bash
git clone <repo-url> 67croissants
cd 67croissants
npm install          # runs `prisma generate` via postinstall
```

### 2. Environment

Copy the example and adjust if needed (defaults work for the local dev cluster):

```bash
cp .env.example .env
```

`.env` variables:

| Variable               | Example value                                                      |
|------------------------|--------------------------------------------------------------------|
| `DATABASE_URL`         | `postgresql://croissants67:croissants67_dev_password@localhost:5433/croissants67?schema=public` |
| `AUTH_SECRET`          | any strong random string (signs session JWTs)                     |
| `NEXT_PUBLIC_APP_URL`  | `http://localhost:3000`                                           |

### 3. Start the local PostgreSQL cluster

The dev cluster lives in `.pgdata/`. After a reboot it won't be running, so start
it with the bundled `pg_ctl` (this is a **user-owned** instance; system PostgreSQL
uses a different auth scheme and is not required):

```bash
mkdir -p .pgdata/socket
/usr/lib/postgresql/16/bin/pg_ctl -D "$(pwd)/.pgdata" -l .pgdata/server.log \
  -o "-p 5433 -k $(pwd)/.pgdata/socket" start
```

Verify it is up:

```bash
pg_isready -h localhost -p 5433        # → accepting connections
```

> The database `croissants67` and user `croissants67` (password
> `croissants67_dev_password`) are pre-created inside `.pgdata`.
>
> **First-time-only** (if `.pgdata` does not exist yet):
> ```bash
> /usr/lib/postgresql/16/bin/initdb -D .pgdata -A trust -U croissants67
> # start as above, then create the role/database:
> psql -h localhost -p 5433 -U croissants67 -d postgres \
>   -c "CREATE ROLE croissants67 LOGIN PASSWORD 'croissants67_dev_password' CREATEDB;"
> psql -h localhost -p 5433 -U croissants67 -d postgres -c "CREATE DATABASE croissants67 OWNER croissants67;"
> ```

### 4. Migrate & seed

```bash
npm run db:migrate     # prisma migrate dev  (creates tables)
npm run db:seed        # tsx prisma/seed.ts   (demo data)
```

The seed creates: **74 products**, **12 categories**, inventory, demo users,
addresses, **4 coupons**, **4 offers**, **60+ historical orders** (for analytics),
and a demo cart.

### 5. Run the app

```bash
npm run dev            # → http://localhost:3000
```

---

## 🔑 Demo Credentials

| Role   | Email                    | Password     |
|--------|--------------------------|--------------|
| Admin  | `admin@67croissants.local`    | `admin123`   |
| Customer | `customer@67croissants.local` | `customer123` |

Admin panel: **http://localhost:3000/admin**

### Demo coupon codes

| Code        | Benefit                                   |
|-------------|-------------------------------------------|
| `FRESH10`   | 10% off (max ₹100)                        |
| `WELCOME20` | 20% off (max ₹200)                        |
| `FLAT50`    | Flat ₹50 off                              |
| `OLD50`     | Expired (used to demo expiry handling)    |

---

## 💳 Demo Payment (important)

**This app does NOT connect to a real payment gateway.** Payments go through a
clean abstraction in `lib/services/payment.ts` that **simulates** a successful
transaction:

- **UPI** — any well-formed UPI ID (e.g. `user@upi`) succeeds.
- **Card** — any valid-looking 16-digit card succeeds; a card number ending in
  **`4242`** intentionally simulates a **declined** payment (useful for testing
  the failure path).
- **COD** — always succeeds (pay on delivery).

Each "payment" generates a fake `TXN-…` transaction id stored on the `Payment`
record. Swap `lib/services/payment.ts` with a real provider (Razorpay, Stripe,
etc.) when going to production — no other code changes are needed.

Delivery rules: free delivery on orders **≥ ₹499**; otherwise the fee depends on
the chosen delivery option.

---

## 🧪 Verification Commands

```bash
npm run typecheck     # TypeScript strict check (tsc --noEmit)
npm run lint          # ESLint (next/core-web-vitals)
npm run build         # production build
npm start             # run the production build (after `npm run build`)
```

Other helpers:

```bash
npm run db:studio     # Prisma Studio UI
npm run db:push       # push schema without a migration
```

---

## 🚀 Deployment

### Vercel / Next.js hosting

1. Provision a managed PostgreSQL (Supabase, Neon, Railway, RDS…).
2. Set the environment variables on the host:
   - `DATABASE_URL` → your managed Postgres connection string
   - `AUTH_SECRET` → a long random value
   - `NEXT_PUBLIC_APP_URL` → your deployment URL
3. Run the migration against the managed DB:
   ```bash
   npx prisma migrate deploy
   ```
4. Seed once (optional, destructive):
   ```bash
   npm run db:seed
   ```
5. Deploy (Vercel auto-detects Next.js). `postinstall` runs `prisma generate`.

> Use a real payment provider in production by updating `lib/services/payment.ts`.
> Images load from Unsplash (see `next.config.js` remote patterns) with a local
> SVG fallback — swap in your own CDN/storage as needed.

### Docker / custom server

```bash
npm run build
npm start -- -p 8080
```

---

## 📄 Project Structure Highlights

- `prisma/schema.prisma` — the single source of truth for the data model
  (Users, Products, Categories, Cart, Wishlist, Orders, Payments, Coupons,
  Offers, Inventory, and more).
- `lib/services/orders.ts` — checkout logic: coupon application, taxes, delivery
  fees, atomic stock decrement via `$transaction`.
- `lib/auth.ts` — JWT session + `requireUser` / `requireAuth` / `requireAdmin`
  guards used by both pages and API routes.
- `app/api/admin/*` — admin CRUD endpoints, all guarded by `requireAdmin`.

---

## 🧰 Troubleshooting

- **PostgreSQL not starting** → ensure `.pgdata/socket` exists and the system
  `postgresql-16` binaries are installed (`/usr/lib/postgresql/16/bin/pg_ctl`).
  The dev cluster is user-owned and does **not** need the system `main` cluster.
- **`prisma` connection errors** → confirm the cluster is running on `5433` and
  `DATABASE_URL` matches.
- **Seeded data missing** → run `npm run db:seed`.
