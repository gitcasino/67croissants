# 67Croissants

**Fresh groceries. Delivered simply.**

67Croissants is a proprietary supermarket e-commerce product: a customer storefront, account area, and admin panel for catalog, inventory, and order fulfilment—backed by PostgreSQL via Prisma.

**Live production:** [https://67croissants.vercel.app/](https://67croissants.vercel.app/)

[![Next.js](https://img.shields.io/badge/Next.js-14.2-black?logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5.22-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)](https://neon.tech/)
[![License: Proprietary](https://img.shields.io/badge/License-Proprietary-lightgrey)](./LICENSE)

---

## Product

Everyday grocery shopping online: browse a catalog of produce, dairy, bakery, pantry staples, and household goods; build a cart and wishlist; check out with coupons and delivery options; and track orders. Store administrators maintain products, categories, inventory, orders, coupons, and offers, and review operational metrics in a dedicated admin panel.

| Audience | What they do |
|----------|----------------|
| Shoppers | Browse, search, cart, checkout, track orders, manage addresses and profile |
| Store administrators | Manage catalog, inventory, fulfilment, promos, and reports |

Detailed engineering status lives in [`spec.md`](./spec.md). This README is the product and operations summary.

---

## Capabilities

Verified against route handlers, services, and pages in this repository.

### Storefront

- Homepage with categories, offer banners, and popular/featured products
- Shop with search, category/price/rating/discount/stock filters, and sorting
- Product detail (pricing, discount %, quantity, cart, wishlist, nutrition panel, related items)
- Cart drawer and cart page; client persistence with server sync for signed-in users
- Wishlist add/remove and move-to-cart
- Checkout wizard: address → delivery → review → payment
- Order history and detail with status timeline

### Commerce rules

- Atomic stock decrement in a Prisma transaction at checkout
- Coupons: percent/fixed, min order, max discount, usage limit, expiry, once per user
- Delivery: free at subtotal ≥ ₹499 after coupon; otherwise STANDARD ₹39 / EXPRESS ₹79 / SCHEDULED ₹29; tax = 5% of discounted subtotal

### Payments (simulated)

Checkout uses a **demo payment provider** (`lib/services/payment.ts`). There is **no real payment gateway**.

| Method | Simulated behavior |
|--------|--------------------|
| UPI | Well-formed UPI IDs succeed; IDs containing `fail` decline |
| Card | Any 16-digit number succeeds; numbers ending `4242` decline |
| COD | Always succeeds |

Do not treat stored payment rows as real money movement. A production gateway would replace that module without changing checkout orchestration.

### Accounts & access

- Register/login with bcrypt password hashing (cost 10)
- HTTP-only signed JWT session cookie (jose, HS256, 7-day expiry)
- Roles: `CUSTOMER` / `ADMIN`
- Account overview, address book, profile and password settings
- Admin UI behind layout guard; admin APIs return `403` for non-admins
- Public registration always creates `CUSTOMER`—no self-service admin path

### Administration

- Dashboard metrics (revenue, orders, charts, low stock, recent orders)
- Product and category CRUD with inventory fields (SKU, stock, reorder point)
- Order list with filter/search/pagination; status updates; optional delivery-agent text when out for delivery
- Coupon and offer CRUD
- Inventory, customers, delivery queue, and reports views
  **Note:** admin Settings is informational only (not persisted). Reports have known labeling quirks—see `spec.md`.

### Cross-cutting

- Zod validation on mutating APIs
- Responsive UI with mobile navigation; loading/error/empty states; toasts
- Local product photography: 62/74 products use license-verified 800×800 WebP photos from Wikimedia Commons (credits and license policy in `IMAGERY.md`); the rest keep SVG illustration fallbacks. Category/offer assets are local SVGs under `public/images/`

---

## Architecture

| Layer | Choice |
|-------|--------|
| Framework | Next.js 14 App Router (RSC + route handlers) |
| Language | TypeScript (strict) |
| UI | Tailwind CSS + Radix-style primitives |
| Database | PostgreSQL on Neon |
| ORM | Prisma 5 |
| Auth | jose JWT cookies + bcryptjs |
| Client state | Zustand (persisted cart/wishlist) |
| Validation | Zod |
| Charts | Recharts |

```mermaid
flowchart TB
  subgraph Client["Browser"]
    UI["Storefront / Admin UI"]
    ZS["Zustand cart · wishlist"]
    UI --- ZS
  end

  subgraph Server["Next.js"]
    RSC["Server components"]
    RH["API route handlers"]
    AUTH["Session + role guards"]
    SVC["services: products · orders · payment"]
  end

  subgraph Data["PostgreSQL (Neon)"]
    P["Prisma Client"]
  end

  UI --> RSC
  UI --> RH
  RSC --> AUTH
  RH --> AUTH
  RH --> SVC
  RSC --> P
  RH --> P
  SVC --> P
  AUTH -.->|"session cookie"| UI
```

**Checkout flow:** client cart → `PUT /api/cart` (signed-in) → `POST /api/checkout` → `createOrderFromCart` (stock, coupon, fees in `$transaction`) → demo `processPayment` → order + payment rows.

**Runtime topology:** Vercel hosts the Next.js app; the app uses Neon’s **pooled** URL at runtime. Prisma CLI migrations use the **direct (unpooled)** URL. See `prisma/schema.prisma` (`directUrl`).

---

## Repository layout

```
app/
  (customer)/     # storefront, auth, account, orders, checkout
  admin/          # admin panel (layout-protected)
  api/            # auth, cart, checkout, orders, addresses, admin/*
components/       # UI primitives and feature components
lib/              # auth, db, validation, services (orders, payment, products)
prisma/           # schema, migrations, idempotent seed
store/            # Zustand stores
public/           # local product/category/offer assets
spec.md           # engineering specification
LICENSE           # proprietary — Rahul Krishna R.
```

---

## Configuration

### Environment variables

| Variable | Purpose | Required | Notes |
|----------|---------|----------|-------|
| `DATABASE_URL` | Pooled Postgres URL (app runtime) | Yes | Neon pooled connection; include `sslmode=require` |
| `DIRECT_URL` | Direct Postgres URL (Prisma CLI) | Yes | Used by migrate/`directUrl` |
| `AUTH_SECRET` | HMAC secret for session JWTs | Yes | Long random value; rotate if leaked |
| `NEXT_PUBLIC_APP_URL` | Public base URL | Production | Local: `http://localhost:3000` · Production: `https://67croissants.vercel.app` |
| `SEED_DEMO_DATA` | Seed demo users/orders | No | See seeding |
| `SEED_DEMO_ADMIN` | Seed development admin | No | **Never enable in production** |

`.env` and `.env*.local` are gitignored. [`.env.example`](./.env.example) contains placeholders only—no real credentials.

### Database

- **Production:** Neon PostgreSQL. Migrations in `prisma/migrations/` are the source of truth.
- **Apply migrations (production/staging):** `npx prisma migrate deploy` from a trusted environment with `DIRECT_URL` set. Vercel build runs `prisma generate` only—not migrations.
- **Schema validate:** `npx prisma validate` · **Status:** `npx prisma migrate status`
- Prefer migrations over `prisma db push`. Do not run `prisma migrate reset` against production without backup and explicit approval.

### Seeding

`prisma/seed.ts` is **idempotent** (fixed IDs + upserts on unique keys).

| Flag | Effect | Default |
|------|--------|---------|
| `SEED_DEMO_DATA` | Demo customers, addresses, cart/wishlist, sample orders | `true` only when the database has zero users; otherwise `false` |
| `SEED_DEMO_ADMIN` | Development-only admin fixture | `false` (must be set explicitly) |

```bash
npm run db:seed
# development only, when a local admin fixture is required:
SEED_DEMO_ADMIN=true npm run db:seed
# catalog-focused re-run on a DB that already has users:
SEED_DEMO_DATA=false npm run db:seed
```

Never enable `SEED_DEMO_ADMIN` on production. Admin accounts in production must be created through a controlled, non-default process.

### Maintainer commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Local dev server → `http://localhost:3000` |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` / `npm run lint` | TypeScript · ESLint |
| `npx prisma migrate deploy` | Apply migrations |
| `npm run db:seed` | Idempotent seed |
| `npm run db:studio` | Prisma Studio |

There is no automated test suite in-repo. Verification is typecheck + lint + build + manual/DB checks.

---

## Production deployment

**Live app:** [https://67croissants.vercel.app/](https://67croissants.vercel.app/)

| Piece | Role |
|-------|------|
| **Vercel** | Builds and hosts the Next.js application |
| **Neon PostgreSQL** | Primary data store (pooled for runtime, direct for migrations) |

High-level relationship:

1. Vercel project environment supplies `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, and `NEXT_PUBLIC_APP_URL`.
2. `NEXT_PUBLIC_APP_URL` for production is `https://67croissants.vercel.app` (used by absolute URL helpers).
3. Schema changes ship as Prisma migrations and are applied with `prisma migrate deploy` outside the Vercel build.
4. Optional catalog seed only with `SEED_DEMO_DATA` guidance above—never admin seeding in production.

This repository does not store production secrets. Vercel/Neon project settings are managed outside Git.

---

## Security & data handling

Operational caveats—not a formal security certification:

- **Secrets:** never commit `.env`, dumps, or `AUTH_SECRET`. Rotating `AUTH_SECRET` invalidates all sessions (no server-side revoke list).
- **Passwords:** bcrypt cost 10; minimum length enforced in validation. Do not reuse demo fixtures in production.
- **Authorization:** role checks in `lib/auth.ts`, admin layout, and admin route handlers. There is no global middleware—new admin endpoints must call `requireAdmin`.
- **Input:** Zod on most mutating APIs; Prisma parameterizes SQL.
- **Payments:** simulated only; not suitable for live checkout as-is.
- **Sessions:** HTTP-only, `sameSite=lax`, `secure` in production; 7-day JWT lifetime.
- **Data:** back up before migrations or destructive data operations. Prefer non-demo seed flags when real users exist.
- **Dependencies:** follow the lockfile; review upgrades deliberately.

---

## Limitations

Summary only—full matrix in [`spec.md`](./spec.md).

- Simulated payments (no gateway, webhooks, or PCI handling)
- Admin settings page not persisted
- Reports labeling/aggregation quirks (including cancelled orders in revenue series)
- Free-form order status transitions; failed payment path does not restore stock
- Delivery agent is free text, not a managed entity
- No automated tests/CI in-repo; no rate limiting; no email/SMS notifications
- Some admin list endpoints are unbounded

---

## License

**Proprietary software.** Copyright (c) 2026 **Rahul Krishna R.** All rights reserved.

See [LICENSE](./LICENSE). Public availability of this repository does not grant rights to copy, modify, distribute, or commercially exploit the Software. Unauthorized use may constitute infringement.
