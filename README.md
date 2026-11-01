# 67Croissants

Fresh groceries. Delivered simply.

67Croissants is a full-stack supermarket e-commerce application built with the **Next.js 14 App Router**. It ships a customer storefront, personal account area, and an admin panel backed by **PostgreSQL** via **Prisma**.

[![Next.js](https://img.shields.io/badge/Next.js-14.2-black?logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5.22-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)](https://neon.tech/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License: Proprietary](https://img.shields.io/badge/License-Proprietary-lightgrey)](./LICENSE)

> **Demo deployment:** no production URL is recorded in this repository (`NEXT_PUBLIC_APP_URL` in the working tree points at `http://localhost:3000`; there is no `vercel.json` or CI workflow). Deploy instructions are below.

---

## Product overview

67Croissants is an online supermarket for everyday grocery shopping. Customers browse a catalog of fresh produce, dairy, bakery, pantry staples, and household goods; manage a cart and wishlist; check out with coupons and delivery options; and track orders. Administrators manage the catalog, inventory, orders, coupons, offers, and review operational metrics from a dedicated admin panel.

### Intended users

| Audience | Role |
|----------|------|
| Shoppers | Browse, search, cart, checkout, track orders, manage addresses and profile |
| Store administrators | Manage products, categories, inventory, orders, coupons, offers, and view reports |

---

## Features

Verified against the actual route handlers, services, and pages in this repository.

### Customer experience

- Homepage with hero, category grid, offer banners, popular/featured product rows, and trust section (`app/(customer)/page.tsx`)
- Shop catalog with server-side search, category / price / rating / discount / stock filters, and sorting (`app/(customer)/shop/page.tsx`, `components/shop/*`)
- Product detail page with pricing, discount %, quantity stepper, add-to-cart, wishlist, nutrition panel, and related products (`app/(customer)/product/[slug]/page.tsx`)
- Category browsing and dedicated search page
- Cart: slide-out drawer + full cart page; Zustand persistence in `localStorage`, server sync for signed-in users (`store/cart-store.ts`, `app/api/cart/route.ts`)
- Wishlist add/remove and move-to-cart (`app/api/wishlist/route.ts`, `store/wishlist-store.ts`)
- Checkout wizard: address → delivery → review → payment (`app/(customer)/checkout/page.tsx`, `app/api/checkout/route.ts`)
- Order history and order detail with status timeline (`app/(customer)/orders/*`)

### Commerce

- Atomic stock decrement inside a Prisma transaction at checkout (`lib/services/orders.ts`)
- Coupon validation (percent/fixed, min order, max discount, usage limit, expiry, once-per-user) (`validateCoupon`)
- Delivery fee rules: free at subtotal ≥ ₹499 after coupon; otherwise STANDARD ₹39 / EXPRESS ₹79 / SCHEDULED ₹29; tax = 5% of discounted subtotal
- Demo payment abstraction (`lib/services/payment.ts`) — **no real gateway**:
  - UPI: any `user@upi`-style ID succeeds; IDs containing `fail` decline
  - Card: any 16-digit number succeeds; numbers ending `4242` decline
  - COD: always succeeds

### Authentication & account

- Registration and login with **bcryptjs** password hashing (cost 10) (`app/api/auth/register`, `app/api/auth/login`)
- HTTP-only signed JWT session cookie via **jose** (HS256, 7-day expiry) (`lib/auth.ts`)
- Role-based access: `CUSTOMER` / `ADMIN`
- Account overview, address book CRUD + default address, profile and password settings (`app/(customer)/account/*`, `app/api/account/*`, `app/api/addresses/*`)

### Administration (`/admin`)

- Dashboard metrics: revenue, orders, 7-day chart, status donut, top products, low-stock alerts (`app/admin/page.tsx`)
- Product CRUD with nested inventory (SKU, stock, reorder point) (`app/api/admin/products/*`)
- Category CRUD with product-count guard on delete (`app/api/admin/categories/*`)
- Order list with status filter/search/pagination; status advance and optional delivery-agent assignment (`app/api/admin/orders/*`)
- Coupon CRUD (`app/api/admin/coupons/*`) and offer CRUD (`app/api/admin/offers/*`)
- Inventory, customers, delivery queue, reports, and settings pages (server components; settings page is currently informational/static)

### Cross-cutting

- Server-side authorization: admin layout redirects non-admins; admin APIs return `403`
- Zod validation on auth, address, cart, checkout, product, category, coupon, and offer inputs (`lib/validation/index.ts`)
- Responsive layout with mobile bottom nav; loading/error/not-found states; sonner toasts
- Local SVG product/category/offer assets under `public/images/`

---

## Screenshots / visual assets

Repository assets (no fabricated screenshots):

| Asset | Path |
|-------|------|
| Social preview | [`public/social-preview.png`](public/social-preview.png) |
| Product fallback | [`public/images/fallback-product.svg`](public/images/fallback-product.svg) |
| Category icons | [`public/images/categories/`](public/images/categories/) |
| Product illustrations | [`public/images/products/`](public/images/products/) |
| Offer banners | [`public/images/offers/`](public/images/offers/) |

---

## Technology stack

| Layer | Choice | Version (lockfile) |
|-------|--------|--------------------|
| Framework | Next.js (App Router, RSC, route handlers) | 14.2.21 |
| UI | React | 18.3.1 |
| Language | TypeScript | 5.9.3 (package range `^5.7.3`) |
| Styling | Tailwind CSS + Radix/shadcn-style primitives | 3.4.19 |
| Database | PostgreSQL (Neon serverless) | provider `postgresql` |
| ORM | Prisma | 5.22.0 |
| Auth | jose (JWT cookies) + bcryptjs | 5.10.0 / 2.4.3 |
| Client state | Zustand (persist) | 5.0.15 |
| Validation | Zod | 3.25.76 |
| Forms | react-hook-form + @hookform/resolvers | — |
| Charts | Recharts | — |
| Animation | framer-motion | — |
| Toasts | sonner | — |
| Lint | ESLint (`next/core-web-vitals`) | — |

### Architecture

```mermaid
flowchart TB
  subgraph Client["Browser"]
    UI["Next.js UI<br/>App Router pages"]
    ZS["Zustand stores<br/>cart / wishlist / ui"]
    UI --- ZS
  end

  subgraph Server["Next.js Server"]
    RSC["Server Components"]
    RH["Route Handlers /api/*"]
    AUTH["lib/auth.ts<br/>JWT session + guards"]
    SVC["lib/services<br/>products · orders · payment"]
    RSC --> AUTH
    RH --> AUTH
    RH --> SVC
  end

  subgraph DB["PostgreSQL (Neon)"]
    P[(Prisma Client)]
  end

  UI -->|"fetch / RSC"| RSC
  UI -->|"fetch JSON"| RH
  RSC --> P
  RH --> P
  SVC --> P
  AUTH -.->|"session cookie"| UI
```

**Data flow (checkout):** client cart (localStorage) → signed-in cart sync (`PUT /api/cart`) → `POST /api/checkout` → `createOrderFromCart` (validate stock, coupon, fees inside `$transaction`) → `processPayment` (demo) → order + payment rows.

---

## Repository structure

```
67croissants/
├─ app/
│  ├─ (customer)/          # storefront, auth pages, account, orders, checkout
│  ├─ admin/               # admin panel (layout-protected)
│  ├─ api/                 # REST route handlers (auth, cart, checkout, admin/*)
│  ├─ layout.tsx           # root layout + metadata
│  └─ globals.css
├─ components/
│  ├─ ui/                  # primitives (button, dialog, sheet, …)
│  ├─ layout/              # navbar, footer, bottom nav
│  ├─ products/ shop/ cart/ checkout/ orders/ home/ account/ admin/
├─ lib/
│  ├─ auth.ts              # session create/validate + requireAuth/requireAdmin
│  ├─ db.ts                # cached Prisma client
│  ├─ validation/          # Zod schemas
│  ├─ services/            # products, orders (checkout), payment (demo)
│  ├─ order-status.ts
│  └─ utils.ts
├─ prisma/
│  ├─ schema.prisma        # data model (19 tables / models)
│  ├─ migrations/          # SQL migrations (prisma migrate)
│  └─ seed.ts              # idempotent demo seed (env-gated)
├─ store/                  # Zustand stores
├─ types/                  # shared TS types
├─ public/                 # local SVG assets + social preview
├─ spec.md                 # engineering specification
├─ README.md
└─ LICENSE                 # proprietary — Rahul Krishna R.
```

---

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | 20.x (tested on 20.20.2) |
| npm | 10+ |
| PostgreSQL | Neon (recommended) or any Postgres 14+ |
| Prisma CLI | 5.22.0 (installed as devDependency) |

---

## Local setup

### 1. Clone and install

```bash
git clone https://github.com/gitcasino/67croissants.git
cd 67croissants
npm install          # postinstall runs `prisma generate`
```

### 2. Environment

```bash
cp .env.example .env
```

Fill in your own values. Never commit `.env`.

### 3. Database (Neon PostgreSQL)

This project is configured for **Neon** (see `prisma/schema.prisma` `directUrl`).

#### Create a Neon project

1. Create a project at [neon.tech](https://neon.tech).
2. Copy the **pooled** connection string → `DATABASE_URL`
3. Copy the **direct (unpooled)** connection string → `DIRECT_URL`

| Variable | Connection type | Used by |
|----------|-----------------|---------|
| `DATABASE_URL` | **Pooled** (Neon pooler / pgBouncer-style) | Next.js app runtime (`PrismaClient`) |
| `DIRECT_URL` | **Direct / unpooled** | Prisma CLI (`migrate`, `db push`) via schema `directUrl` |

Both URLs should include `?sslmode=require`. They typically share the same database name (e.g. `neondb`) but differ in host/port routing.

#### Apply schema and seed (development)

```bash
npx prisma migrate deploy   # apply prisma/migrations/* — safe on empty or existing DBs
npm run db:seed             # idempotent demo seed (see flags below)
```

**Development vs production**

| Operation | Development | Production |
|-----------|-------------|------------|
| `npx prisma migrate deploy` | ✅ after schema changes | ✅ required on deploy |
| `npx prisma migrate dev` | ✅ creates/updates local migrations | ❌ avoid (can create drift) |
| `npm run db:seed` | ✅ catalog + optional demo data | ⚠️ catalog only by default; see flags |
| `SEED_DEMO_ADMIN=true` | ✅ creates dev admin | ❌ never |
| `prisma db push` | ⚠️ shortcut without migration history | ❌ avoid |
| `prisma migrate reset` | ⚠️ destructive | ❌ never without backup + approval |

### 4. Seed flags

| Flag | Effect | Default |
|------|--------|---------|
| `SEED_DEMO_DATA` | Seed demo customers, addresses, cart/wishlist, sample orders | `true` when user count is 0; otherwise `false` |
| `SEED_DEMO_ADMIN` | Upsert `admin@67croissants.local` / `admin123` | `false` (must be explicit) |

```bash
# Fresh local DB with full demo dataset + dev admin
SEED_DEMO_ADMIN=true npm run db:seed

# Catalog only (safe-ish on a shared/staging DB that already has users)
SEED_DEMO_DATA=false npm run db:seed
```

Seed is **idempotent**: fixed IDs + upserts on unique keys (`slug`, `email`, `code`, `orderNumber`). Re-running does not duplicate catalog rows. Demo orders are skipped if any orders already exist.

### 5. Run the app

```bash
npm run dev            # → http://localhost:3000
```

---

## Commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serve production build |
| `npm run lint` | ESLint (`next/core-web-vitals`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:migrate` | `prisma migrate dev` (development) |
| `npm run db:seed` | `tsx prisma/seed.ts` |
| `npm run db:studio` | Prisma Studio |
| `npm run db:push` | `prisma db push` (schema-only; prefer migrations) |
| `npx prisma migrate deploy` | Apply migrations (staging/production) |
| `npx prisma migrate status` | Check migration status |

There is **no automated test suite** in this repository (no `npm test`, no test runner configured). Verification is typecheck + lint + build + manual/DB checks.

---

## Authentication & authorization

- **Session:** JWT in HTTP-only cookie `67croissants_session`, signed with `AUTH_SECRET` (HS256), `sameSite=lax`, `secure` in production, 7-day max age.
- **Password storage:** bcryptjs hash (cost factor 10). Plaintext passwords are never stored.
- **Guards:**
  - `requireAuth` / `getCurrentUser` — any signed-in user (DB-backed session user lookup)
  - `requireAdmin` — requires `role === "ADMIN"`
- **Admin pages:** `app/admin/layout.tsx` redirects non-admins to `/login`.
- **Admin APIs:** every handler under `app/api/admin/**` returns `403` when `requireAdmin()` is null.
- **Registration** always creates `Role.CUSTOMER` — there is no public path to admin.
- **Admin access** is granted only by seeding with `SEED_DEMO_ADMIN=true` or by manually updating a user’s `role` in the database.

---

## Deployment (Vercel)

1. Provision Neon (or compatible managed Postgres).
2. Import the repo into Vercel (Next.js auto-detected).
3. Set project environment variables:

   | Variable | Value |
   |----------|-------|
   | `DATABASE_URL` | Neon **pooled** URL |
   | `DIRECT_URL` | Neon **direct** URL |
   | `AUTH_SECRET` | Long random string (`openssl rand -base64 48`) |
   | `NEXT_PUBLIC_APP_URL` | Production origin, e.g. `https://your-domain.vercel.app` |

4. From a machine with network access to the database, run once:

   ```bash
   npx prisma migrate deploy
   ```

   Vercel’s build does not run migrations automatically (`postinstall` only runs `prisma generate`).

5. Optional catalog seed (see flags). Do **not** set `SEED_DEMO_ADMIN=true` in production.

6. Deploy. Set `NEXT_PUBLIC_APP_URL` to the final production URL after the first successful deploy if the domain changes.

**Payments:** production checkout still uses the demo provider in `lib/services/payment.ts`. Replace that module with a real gateway before taking live orders.

---

## Data model overview

19 Prisma models (see `prisma/schema.prisma` and migration `20260831144911_init`).

```mermaid
erDiagram
  User ||--o{ Address : has
  User ||--o{ Order : places
  User ||--o| Cart : owns
  User ||--o| Wishlist : owns
  User ||--o{ Payment : pays
  User ||--o{ CouponUsage : redeems
  User ||--o{ OfferUsage : redeems
  Category ||--o{ Product : contains
  Product ||--o| Inventory : stock
  Product ||--o{ CartItem : in
  Product ||--o{ WishlistItem : in
  Product ||--o{ OrderItem : snapshot
  Cart ||--o{ CartItem : contains
  Wishlist ||--o{ WishlistItem : contains
  Order ||--o{ OrderItem : contains
  Order ||--o{ Payment : has
  Order }o--|| Address : ships_to
  Order ||--o| CouponUsage : uses
  Coupon ||--o{ CouponUsage : tracks
  Offer ||--o{ CategoryOnOffer : targets
  Category ||--o{ CategoryOnOffer : targeted
  Offer ||--o{ ProductOffer : targets
  Product ||--o{ ProductOffer : targeted
  Offer ||--o{ OfferUsage : tracks
```

**Ownership highlights**

- `Order.userId` / `Order.addressId` — RESTRICT (cannot delete a user/address that has orders without handling orders first)
- `Payment.userId` — RESTRICT; `Payment.orderId` — CASCADE
- `CartItem` / `WishlistItem` — CASCADE on parent and product
- `OrderItem` — CASCADE with order; product FK RESTRICT (snapshot fields keep line-item history even if product is edited)
- `Inventory` — CASCADE with product

---

## Environment variable reference

| Variable | Purpose | Required | Example (placeholder only) |
|----------|---------|----------|----------------------------|
| `DATABASE_URL` | Pooled Postgres URL for runtime | ✅ | `postgresql://user:pass@host/db?sslmode=require` |
| `DIRECT_URL` | Direct Postgres URL for Prisma CLI | ✅ | `postgresql://user:pass@host/db?sslmode=require` |
| `AUTH_SECRET` | HMAC secret for session JWTs | ✅ | long random string |
| `NEXT_PUBLIC_APP_URL` | Public base URL | ✅ (prod) | `http://localhost:3000` |
| `SEED_DEMO_DATA` | Seed demo users/orders | ❌ | `true` / `false` |
| `SEED_DEMO_ADMIN` | Seed development admin | ❌ | `true` (dev only) |

`.env` and `.env*.local` are gitignored. `.env.example` contains placeholders only.

---

## Error diagnosis & troubleshooting

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `Environment variable not found: DATABASE_URL` | Missing/empty `.env` | Copy `.env.example`, fill values, restart |
| Migration fails over pooler | Running migrate on pooled URL | Ensure `DIRECT_URL` is set; schema uses `directUrl` |
| `prisma migrate status` shows pending | Migrations not applied | `npx prisma migrate deploy` |
| Empty catalog / no demo data | Seed not run or skipped | `npm run db:seed` (check `SEED_DEMO_DATA`) |
| Login always fails | Wrong `AUTH_SECRET` across deploys or wrong password | Verify secret; reseed demo users only in dev |
| Images 404 | External URL blocked or missing local asset | Use `/images/products/*.svg` paths from repo |
| Checkout “Insufficient stock” | Inventory too low | Adjust stock in admin → Inventory / Products |
| Admin redirected to `/login` | Not ADMIN or no session | `SEED_DEMO_ADMIN=true` seed in dev, or promote user in DB |
| Build fails typecheck | Local TS errors | `npm run typecheck` and fix |

---

## Security guidance

- **Secrets:** never commit `.env`, database dumps, or session secrets. Rotate `AUTH_SECRET` if leaked (invalidates all sessions).
- **Admin accounts:** do not seed or promote admins in production with known passwords. Create the first production admin via a controlled one-off process (e.g. temporary env flag, then remove).
- **Passwords:** bcrypt cost 10; minimum 6 characters enforced by Zod (consider raising for production policy).
- **Sessions:** HTTP-only, signed JWT; no server-side revocation list — changing `AUTH_SECRET` or waiting for expiry are the current invalidation options.
- **Authorization:** enforced in route handlers and admin layout; there is no global middleware — new admin endpoints must call `requireAdmin`.
- **Injection:** Prisma parameterizes queries; user input is validated with Zod on mutating APIs.
- **Payments:** demo only — never treat demo `Payment` rows as real money movement.
- **Production data:** back up before migrations or seeds. Prefer `SEED_DEMO_DATA=false` when users already exist.
- **Dependencies:** pin via lockfile; review updates; avoid unnecessary major upgrades.
- **Backups:** enable Neon PITR / scheduled backups for production projects; test restores periodically.

---

## Current limitations

Documented as implemented vs proposed — see [`spec.md`](./spec.md) for the full status matrix.

**Implemented & verified (typecheck/build/DB schema)**

- Full storefront, account, and admin surfaces listed above
- Prisma schema + single init migration; empty Neon DB with schema applied

**Partially implemented / known gaps**

- Admin **Settings** page is static/informational (no persistence API)
- Reports page has labeling/aggregation quirks (top-products vs categories; cancelled orders included in revenue series)
- Product edit form may require re-entering SKU (inventory SKU not preloaded into form state)
- No automated tests; no CI workflow in-repo
- Order status transitions are free-form (no enforced state machine server-side)
- Payment failure does not restore decremented stock in the same flow
- Delivery agent is free text, not a managed entity
- No rate limiting / CSRF beyond SameSite=Lax cookies
- No email/SMS notifications

**Proposed (not implemented)**

- Real payment provider integration
- Order state machine + stock restore on cancel
- Admin settings persistence
- Test suite (unit + integration) and CI
- Pagination on unbounded admin list endpoints
- Product reviews, search full-text index, inventory reservations

---

## Contributing

This is a **proprietary** project (see [LICENSE](./LICENSE)). Public GitHub availability does not grant permission to copy, modify, or redistribute.

If you have been granted written permission to contribute:

1. Branch from `main`.
2. Keep changes focused; do not upgrade major dependencies without discussion.
3. Run `npm run typecheck`, `npm run lint`, and `npm run build` before opening a PR.
4. Do not commit secrets, `.env`, dumps, or unrelated generated artifacts.

---

## License

**Proprietary software.** Copyright (c) 2026 **Rahul Krishna R.** All rights reserved.

See [LICENSE](./LICENSE) for full terms. Unauthorized use, modification, or redistribution is prohibited.
