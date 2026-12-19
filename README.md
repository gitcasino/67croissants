# 67Croissants

**Fresh groceries. Delivered simply.**

67Croissants is a proprietary, customer-facing supermarket e-commerce product: storefront, account area, server-synced cart, checkout, and order history, backed by PostgreSQL via Prisma. This distribution is intentionally **customer-only**; the administrative surface has been removed.

**Live production:** [https://67croissants.vercel.app/](https://67croissants.vercel.app/)

[![Next.js](https://img.shields.io/badge/Next.js-16.5-black?logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5.22-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)](https://neon.tech/)
[![License: Proprietary](https://img.shields.io/badge/License-Proprietary-lightgrey)](./LICENSE)

---

## Product

Shoppers browse produce, dairy, bakery, pantry staples, and household goods; build a cart and wishlist; apply coupons; choose delivery; pay through a simulated provider; and track orders. Catalog data is initialized from the seed and database. There is no administrative UI or admin API in this package.

| Audience | What they do |
|----------|--------------|
| Shoppers | Browse, search, cart, checkout, track orders, manage addresses and profile |

Detailed engineering notes are in [`spec.md`](./spec.md). This README is the product and operations summary.

---

## Capabilities

### Storefront

- Homepage with categories, offer banners, and popular/featured products
- Shop with search, category/price/rating/discount/stock filters, and sorting
- Product detail with pricing, discount, quantity, cart, wishlist, nutrition panel, and related items
- Cart drawer and cart page; guest cart in local storage, merged and persisted server-side after login
- Wishlist add/remove and move-to-cart
- Checkout wizard: address → delivery → review → payment
- Order history and detail with status timeline and print view

### Commerce

- Server-authoritative authenticated cart: active-product checks, stock clamping, quantity cap 99, server-side prices
- Atomic stock decrement at order creation
- Coupons: percent/fixed, minimum order, maximum discount, usage limit, expiry, once per user
- Delivery: free at discounted subtotal ≥ ₹499; otherwise STANDARD ₹39 / EXPRESS ₹79 / SCHEDULED ₹29; tax = 5% of discounted subtotal
- Required checkout idempotency key on orders (migration applied 2026-12-11)
- Transactional order creation with current database prices, stock decrement, coupon claim, and per-user coupon locking
- COD orders remain payment-`PENDING` until delivery; simulated CARD/UPI payments capture immediately
- Failed payments cancel the order, restore stock, release coupon usage exactly once, and keep the cart for retry
- Duplicate submissions return the original order; in-progress/unresolved attempts return explicit retry codes

### Payments (simulated)

Checkout uses a **demo payment provider** (`lib/services/payment.ts`). There is **no real payment gateway**.

| Method | Simulated behavior |
|--------|--------------------|
| UPI | Well-formed UPI IDs succeed; IDs containing `fail` decline |
| Card | Any 16-digit number succeeds; numbers ending `4242` decline |
| COD | Checkout is accepted, but payment stays `PENDING` until delivery |

Successful simulated CARD/UPI payments are marked `SUCCESS` and clear the cart. COD orders clear the cart and remain `PENDING`. Failed payments cancel the order, restore inventory and coupon usage, and keep the cart for retry. Do not treat stored payment rows as real money movement. A production gateway would replace that module without changing checkout orchestration.

### Accounts and access

- Register/login with bcrypt password hashing (cost 10, minimum 8 characters for new passwords)
- HTTP-only signed JWT session cookie (`jose`, HS256, 7-day expiry)
- Account overview, address book, profile and password settings
- Public registration always creates a customer account
- Customer-only scope: no admin UI, admin navigation, admin guard, or admin API routes
- Checkout requires an authenticated session and a delivery address

### Security and cross-cutting

- Zod validation on mutating APIs; Prisma parameterizes SQL
- Cross-site origin rejection on mutating routes
- Best-effort in-memory rate limits for login, registration, password, checkout, coupons, cart, wishlist, addresses, and settings
- Security headers: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, HSTS; `X-Powered-By` disabled
- Responsive UI with mobile navigation, loading/error/empty states, and toasts
- Local product photography: 62/74 products use license-verified 800×800 WebP photos from Wikimedia Commons (credits in [`IMAGERY.md`](./IMAGERY.md)); the rest use SVG illustration fallbacks. Category/offer assets are local SVGs under `public/images/`

---

## Architecture

| Layer | Choice |
|-------|--------|
| Framework | Next.js 16 App Router (RSC + route handlers) |
| Language | TypeScript (strict) |
| UI | Tailwind CSS + Radix primitives |
| Database | PostgreSQL on Neon |
| ORM | Prisma 5 |
| Auth | jose JWT cookies + bcryptjs |
| Client state | Zustand (local cache) plus server cart sync |
| Validation | Zod 4 |

```mermaid
flowchart TB
  subgraph Client["Browser"]
    UI["Storefront UI"]
    ZS["Zustand cart · wishlist"]
    UI --- ZS
  end

  subgraph Server["Next.js"]
    RSC["Server components"]
    RH["API route handlers"]
    AUTH["Customer session guards"]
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

**Checkout flow:** guest cart in local storage → `CartSync` merges via `POST /api/cart/merge` on login → authenticated mutations persist server-side → `POST /api/checkout` (required idempotency key) → `placeOrder` → `createOrderFromCart` reads the server cart, revalidates coupon/address, decrements stock, and creates the order in one transaction → demo `processPayment` → payment finalized and cart cleared; failed payment rolls back inventory/coupon and keeps the cart.

**Runtime topology:** Vercel hosts the Next.js app; the app uses Neon’s **pooled** URL at runtime. Prisma CLI migrations use the **direct (unpooled)** URL. See `prisma/schema.prisma` (`directUrl`).

---

## Repository layout

```text
app/
  (customer)/     # storefront, auth, account, orders, checkout
  api/            # auth, cart, checkout, orders, addresses, coupons, wishlist
components/       # UI primitives and feature components
lib/              # auth, db, validation, http/rate-limit, services
prisma/           # schema, migrations, idempotent seed
store/            # Zustand stores
tests/            # unit and database integration tests (Node test runner)
public/           # local product/category/offer assets
spec.md           # current engineering specification
IMAGERY.md        # product image sources and licenses
LICENSE           # proprietary — Rahul Krishna R.
```

---

## Configuration

Requires Node.js **>= 20.9** (Next.js 16 requirement).

### Environment variables

| Variable | Purpose | Required | Notes |
|----------|---------|----------|-------|
| `DATABASE_URL` | Pooled Postgres URL (app runtime) | Yes | Neon pooled connection; include `sslmode=require` |
| `DIRECT_URL` | Direct Postgres URL (Prisma CLI) | Yes | Used by migrate/`directUrl` |
| `AUTH_SECRET` | HMAC secret for session JWTs | Yes | Long random value; rotate if leaked |
| `NEXT_PUBLIC_APP_URL` | Public base URL | Production | Local: `http://localhost:3000` · Production: `https://67croissants.vercel.app` |
| `SEED_MODE` | Seed safety mode | No | `production`, `development`, or `qa`; see seeding |
| `TEST_DATABASE_URL` | Isolated DB for integration tests | Tests only | Never point at production |
| `PAYMENT_SIMULATION_DELAY_MS` | Demo payment latency | No | Defaults to `1200`; tests set `0` |

`.env` and `.env*.local` are gitignored. [`.env.example`](./.env.example) contains placeholders only—no real credentials.

### Database

- **Production:** Neon PostgreSQL. Migrations in `prisma/migrations/` are the source of truth.
- **Apply migrations:** `npx prisma migrate deploy` from a trusted environment with `DIRECT_URL` set. Vercel builds run `prisma generate` only, not migrations.
- **Schema validate:** `npx prisma validate` · **Status:** `npx prisma migrate status`
- Prefer migrations over `prisma db push`. Do not run `prisma migrate reset` against production without backup and explicit approval.
- The `20261211000000_add_order_idempotency` migration is applied to the configured database as of 2026-12-11.

### Seeding

`prisma/seed.ts` is idempotent (fixed IDs + upserts on unique keys). It never creates an admin account.

| Mode | Effect | Default |
|------|--------|---------|
| `SEED_MODE=production` | Catalog, coupons and offers only | When `NODE_ENV=production` |
| `SEED_MODE=development` | Catalog plus one designated testing customer | Outside production |
| `SEED_MODE=qa` | All demo customers, addresses, cart/wishlist and sample orders | Must be explicit |

```bash
npm run db:seed
# full QA fixtures on an isolated database:
SEED_MODE=qa npm run db:seed
# production-safe catalog initialization:
SEED_MODE=production npm run db:seed
```

Production mode never creates users or known-password accounts. `SEED_DEMO_DATA` remains as a legacy alias (`true` → QA outside production, `false` → catalog only).

### Maintainer commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Local dev server → `http://localhost:3000` |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` / `npm run lint` | TypeScript · ESLint |
| `npm test` | Unit tests with Node + `tsx`; integration tests skip unless `TEST_DATABASE_URL` is set |
| `npm run test:integration` | Cart/checkout integration tests against an isolated Postgres database |
| `npx prisma migrate deploy` | Apply migrations |
| `npm run db:seed` | Idempotent seed |
| `npm run db:studio` | Prisma Studio |

Verification performed on 2026-12-11: typecheck, lint, 18 unit tests, 22 isolated-database cart/checkout integration tests, production build, local production API/page checks against the isolated database, and `npm audit --omit=dev` (0 vulnerabilities). Runtime checks covered COD pending orders, duplicate idempotency, failed CARD rollback, successful CARD capture, success-page guards, order history, print controls, and auth/cross-site rejection. The idempotency migration is applied. Full browser checkout against the configured production database is not verified because no end-to-end production order was written.

---

## Production deployment

**Live app:** [https://67croissants.vercel.app/](https://67croissants.vercel.app/)

| Piece | Role |
|-------|------|
| **Vercel** | Builds and hosts the Next.js application |
| **Neon PostgreSQL** | Primary data store (pooled for runtime, direct for migrations) |

1. Vercel project environment supplies `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, and `NEXT_PUBLIC_APP_URL`.
2. Checkout sessions use secure, HTTP-only cookies; production should be HTTPS-only.
3. Schema changes ship as Prisma migrations and are applied with `prisma migrate deploy` outside the Vercel build.
4. Optional seed using `SEED_MODE=production` for catalog-only initialization. The seed never creates admin accounts.
5. Back up the database before migrations or destructive data operations.

This repository does not store production secrets. Vercel/Neon project settings are managed outside Git.

---

## Security and data handling

Operational caveats—not a formal security certification:

- **Secrets:** never commit `.env`, dumps, or `AUTH_SECRET`. Rotating `AUTH_SECRET` invalidates all sessions.
- **Passwords:** bcrypt cost 10; new passwords require at least 8 characters. Do not reuse demo fixtures in production.
- **Authorization:** customer session checks use `requireAuth`/`getCurrentUser` in `lib/auth.ts`. Data queries are scoped by `userId`.
- **Input:** Zod on mutating APIs; cross-site origin checks on mutations; Prisma parameterizes SQL.
- **Rate limiting:** in-memory and per instance, not distributed. Use platform/WAF controls for stronger protection.
- **Payments:** simulated only; not suitable for live checkout as-is.
- **Sessions:** HTTP-only, `sameSite=lax`, `secure` in production; 7-day JWT lifetime; no server-side revocation list.
- **Headers:** baseline security headers are configured in `next.config.js`; no CSP is configured.
- **Dependencies:** production dependency audit is clean at the documented verification date; keep the lockfile and re-audit on upgrades.

---

## Limitations

Summary only—full detail in [`spec.md`](./spec.md).

- Simulated payments (no gateway, webhooks, refunds, or PCI handling)
- No admin UI or admin API in this customer-only distribution
- No CI workflow
- No email/SMS notifications, password reset, email verification, or MFA
- In-memory rate limiting only; no CSP
- Order fulfilment/status management must be handled outside this package if needed
- Demo users and orders were removed on 2026-12-11 after verified backups. One QA test customer remains with a unique password stored outside the repository; rotate or remove it after validation.

---

## License

**Proprietary software.** Copyright (c) 2026 **Rahul Krishna R.** All rights reserved.

See [LICENSE](./LICENSE). Public availability of this repository does not grant rights to copy, modify, distribute, or commercially exploit the Software. Unauthorized use may constitute infringement.

Third-party components remain subject to their own licenses; product image credits are in [`IMAGERY.md`](./IMAGERY.md) and LGPL notices are in [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
