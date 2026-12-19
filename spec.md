# 67Croissants — Engineering Specification

| Field | Value |
|-------|-------|
| **Document** | `spec.md` |
| **Status** | Current customer-only specification, verified 2026-12-11 |
| **Scope** | Storefront, customer accounts, cart, checkout, orders, data model, seed, security, deployment |
| **Stack** | Next.js 16.5.1 · React 19.2 · TypeScript 5 · Prisma 5.22 · PostgreSQL/Neon · Zod 4 |
| **Related** | [README.md](./README.md) · [LICENSE](./LICENSE) · [IMAGERY.md](./IMAGERY.md) |

---

## 1. Purpose and scope

67Croissants is a proprietary, customer-facing grocery e-commerce application. This distribution is intentionally **customer-only**: the administrative UI, admin navigation, admin API routes, admin guard, and admin service layer have been removed.

In scope:

- Storefront catalog, search, product, categories, offers
- Cart and wishlist
- Customer registration, login, account settings, address book
- Checkout, coupons, delivery options, simulated payment, order history
- Prisma schema, migrations, seed modes, deployment and operational documentation

Out of scope:

- Real payment gateway, PCI handling, webhooks, refunds
- Admin/back-office tooling
- Email/SMS/analytics/logistics integrations
- CI pipelines

---

## 2. Architecture

| Layer | Choice |
|-------|--------|
| Framework | Next.js 16 App Router with React Server Components and route handlers |
| Language | TypeScript, strict |
| UI | Tailwind CSS, Radix primitives, Lucide, Sonner, Framer Motion |
| Data | PostgreSQL on Neon via Prisma 5 |
| Auth | HTTP-only signed JWT cookie (`jose`, HS256, 7-day expiry) + bcryptjs |
| Client state | Zustand for cart and wishlist, with authenticated server-cart sync |
| Validation | Zod 4 |

```text
Browser
  ├─ RSC pages ──────────────► Prisma ─► PostgreSQL (Neon)
  ├─ route handlers ─────────► services / Prisma
  └─ Zustand cart/wishlist ──► /api/cart, /api/wishlist

Checkout:
  local cart → CartSync merge on login → POST /api/cart/merge
  → POST /api/checkout (required idempotency key) → placeOrder
  → createOrderFromCart (transaction) → processPayment (simulated)
  → finalize + clear cart, or roll back stock/coupon and keep cart
```

Runtime uses the Neon **pooled** URL (`DATABASE_URL`). Prisma CLI migrations use the **direct** URL (`DIRECT_URL`).

---

## 3. Pages

| Route | Purpose |
|-------|---------|
| `/` | Homepage, categories, offers, featured/popular products |
| `/shop` | Catalog with filters and sorting |
| `/search` | Search results |
| `/categories` | Category index |
| `/category/[slug]` | Category catalog |
| `/product/[slug]` | Product detail, add to cart/wishlist |
| `/cart` | Full cart |
| `/checkout` | Authenticated checkout wizard |
| `/checkout/success` | Order confirmation for the signed-in owner |
| `/login`, `/register` | Customer auth with safe `next` redirects |
| `/account` | Account overview |
| `/account/addresses` | Address book |
| `/account/settings` | Profile and password |
| `/orders` | Customer order history |
| `/orders/[id]` | Own order detail and print view |
| `/wishlist` | Saved products |
| `/about`, `/contact` | Static information pages |

---

## 4. API route handlers

| Route | Methods | Access | Notes |
|-------|---------|--------|-------|
| `/api/auth/register` | POST | Public | Rate-limited; creates customer only |
| `/api/auth/login` | POST | Public | IP and account rate limits |
| `/api/auth/logout` | POST | Public | Clears session cookie |
| `/api/account/settings` | PATCH | Customer | Validated name/phone |
| `/api/account/password` | POST | Customer | Current-password check, bcrypt |
| `/api/addresses` | GET, POST | Customer | Own addresses only |
| `/api/addresses/[id]` | PATCH, DELETE | Customer | Ownership check; partial schema |
| `/api/cart` | GET, POST, PUT, PATCH, DELETE | Customer | Server-authoritative cart operations |
| `/api/cart/merge` | POST | Customer | Atomic guest-cart merge |
| `/api/wishlist` | GET, POST | Customer | Toggle product |
| `/api/coupons/validate` | POST | Customer | Display-time validation only |
| `/api/checkout` | POST | Customer | Idempotent order + payment |
| `/api/orders` | GET | Customer | Own order history |
| `/api/orders/[id]` | GET | Customer | Own order only |

All mutating routes reject cross-site browser origins and use no-store rate-limit responses where configured. No admin API route exists.

---

## 5. Cart

The server is the source of truth for authenticated customers.

- `GET /api/cart` returns server-normalized product data and stock.
- `POST /api/cart` adds a single validated product line and clamps it to available stock and `MAX_CART_QUANTITY` (99).
- `PATCH /api/cart` sets one line quantity; zero removes it, and the value is clamped to stock.
- `DELETE /api/cart` clears the cart, or removes one product when `productId` is supplied.
- `PUT /api/cart` replaces the cart from a line array, deduplicates by product, ignores invalid product IDs, drops inactive/out-of-stock products, clamps quantities to stock, and never trusts client prices.
- `POST /api/cart/merge` atomically combines the guest cart with the authenticated cart, deduplicating products and clamping to stock.
- The Zustand store keeps a local cache for responsiveness, tracks `ownerId`, `ready`, and `revision`, clamps client quantities to known stock, debounces/serializes syncs, and exposes `syncCartNow`.
- `CartSync` merges a guest cart after login, hydrates the authenticated cart, and resets local state on logout.
- Checkout calls `syncCartNow()` before placing an order.
- Cart service tests use an isolated `TEST_DATABASE_URL`; the configured production database is never used for tests.

---

## 6. Checkout and payment

`POST /api/checkout`:

1. Rejects cross-site requests, requires a customer session, and applies checkout rate limiting.
2. Validates `addressId`, delivery option, payment method, notes, coupon, payment details, and a required 16–128 character idempotency key from the JSON body or `Idempotency-Key` header.
3. Requires a card object for `CARD` and a valid UPI ID for `UPI`.
4. `placeOrder` resolves an existing order by idempotency key before creating anything; duplicate COD/successful CARD/UPI requests reconcile and return the original order.
5. `createOrderFromCart` runs one transaction: reads the **server cart**, verifies address ownership, validates the coupon under `pg_advisory_xact_lock(hashtext("CODE:userId"))`, conditionally decrements stock, creates the order/items, and claims coupon usage with a guarded `usedCount` update.
6. Processes the simulated payment: COD creates a `PENDING` payment; CARD/UPI creates `SUCCESS` or `FAILED`.
7. On success or accepted COD, marks the order payment status, clears the server cart, and returns the order.
8. On failure, claims cancellation once, marks pending payments `FAILED`, restores inventory and coupon usage exactly once, and leaves the cart intact for retry. A transaction with a successful payment cannot be rolled back.

Idempotency:

- `Order.idempotencyKey` is optional at the schema level for migrated rows but unique; the checkout API requires it.
- Duplicate resolved checkouts return the original order with `duplicate: true`; in-progress attempts return `409 CHECKOUT_IN_PROGRESS`; failed attempts return `409 CHECKOUT_FAILED`; cancelled orders with successful payments return `409 CHECKOUT_NEEDS_REVIEW`.
- The client keeps the same key on in-progress/review responses and regenerates it only after terminal failures.
- The migration adding this column was applied to the configured live database on 2026-12-11.

Shipping and tax:

- Free standard delivery at discounted subtotal ≥ ₹499; otherwise STANDARD ₹39, EXPRESS ₹79, SCHEDULED ₹29.
- Tax = 5% of discounted subtotal; coupon discount is clamped to the subtotal.
- Coupons: percent/fixed, minimum order, maximum discount, usage limit, expiry, once per user. Per-user use is serialized by the advisory lock; global max usage is enforced by the conditional increment.

Payments are **simulated only**. UPI values containing `fail` decline; card numbers ending `4242` decline; COD is accepted but remains `PENDING` until delivery. No real money moves.

---

## 7. Authentication and security

- Public registration always creates `CUSTOMER`.
- Passwords are bcrypt-hashed at cost 10; new passwords require at least 8 characters.
- Sessions are HTTP-only, `sameSite=lax`, `secure` in production, signed with `AUTH_SECRET`.
- `AUTH_SECRET` rotation invalidates all sessions; there is no server-side revocation list.
- Customer routes use `requireAuth`/`getCurrentUser`; addresses, orders, cart, and wishlist are scoped by `userId`.
- Mutating endpoints validate Zod schemas and reject cross-site `Origin` headers.
- Login, registration, password change, checkout, coupon validation, cart sync, wishlist, addresses, and settings use best-effort in-memory rate limiting. On serverless hosting this is per instance, not a distributed limiter.
- Security headers are set globally: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, and HSTS. `X-Powered-By` is disabled.
- No HTML injection sinks (`dangerouslySetInnerHTML`, `innerHTML`, `eval`) are present.
- `npm audit --omit=dev` reported 0 vulnerabilities as of 2026-12-11.

Known gaps:

- No distributed rate limiter or WAF configuration.
- No CSP (Next.js inline runtime scripts require a nonce/hash strategy).
- Simulated payments are not production-safe.
- No email verification, password reset, MFA, or session revocation UI.

---

## 8. Data model

Prisma contains 18 models and 5 enums.

Models:

`User`, `Address`, `Category`, `Product`, `Inventory`, `Cart`, `CartItem`, `Wishlist`, `WishlistItem`, `Order`, `OrderItem`, `Payment`, `Coupon`, `CouponUsage`, `Offer`, `CategoryOnOffer`, `ProductOffer`, `OfferUsage`.

Enums:

`Role`, `OrderStatus`, `PaymentStatus`, `PaymentMethod`, `DeliveryOption`.

Key relationships and constraints:

- One cart per user; one wishlist per user.
- `CartItem` and `WishlistItem` are unique per product.
- `Order` belongs to one user and one address.
- `Payment` belongs to an order.
- `CouponUsage` is unique per coupon/order and user/coupon.
- `Order.idempotencyKey` is optional at the schema level for migrated rows and unique; checkout requires it.
- Inventory is one row per product.
- Catalog seed IDs are stable and upserted.

Migrations:

- `20260831144911_init`
- `20261211000000_add_order_idempotency` (applied 2026-12-11)

---

## 9. Seed modes

`prisma/seed.ts` is idempotent and never creates an admin account.

| Mode | Behavior |
|------|----------|
| `production` | Catalog, coupons, offers only; no users/addresses/cart/wishlist/orders |
| `development` | Catalog plus one designated testing customer and their cart/wishlist |
| `qa` | All demo customers, addresses, cart/wishlist, sample orders and payments |

Defaults: `production` when `NODE_ENV=production`, otherwise `development`. `SEED_MODE` takes precedence. Legacy `SEED_DEMO_DATA` maps `false` to catalog-only and `true` to QA outside production.

---

## 10. Environment

| Variable | Required | Purpose |
|----------|----------|---------|
| `DATABASE_URL` | Yes | Pooled Neon URL used at runtime |
| `DIRECT_URL` | Yes | Direct Neon URL used by Prisma CLI |
| `AUTH_SECRET` | Yes | JWT signing secret |
| `NEXT_PUBLIC_APP_URL` | Production | Public base URL/origin allowlist |
| `SEED_MODE` | No | `production`, `development`, or `qa` |

`.env` and `.env*.local` are gitignored. `.env.example` contains placeholders only. Integration tests require a separate `TEST_DATABASE_URL`; it must never point at the production database.

---

## 11. Commands and verification

| Command | Purpose |
|---------|---------|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serve production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint flat config |
| `npm test` | Node test runner with `tsx`; DB integration tests skip unless `TEST_DATABASE_URL` is set |
| `npm run test:integration` | Cart/checkout tests against an isolated Postgres DB |
| `npm run db:seed` | Idempotent seed |
| `npx prisma migrate deploy` | Apply committed migrations |
| `npx prisma migrate status` | Migration status |
| `npm run db:studio` | Prisma Studio |

Verification on 2026-12-11:

- `npx tsc --noEmit --incremental false` — passed
- `npm run lint` — passed
- `npm test` — 18 unit tests passed; integration suite skipped without `TEST_DATABASE_URL`
- `npm run test:integration` — 22 tests passed against an isolated local Postgres database
- `npm run build` — passed; no admin routes in the route manifest
- Local production server against the isolated database — `/` 200 with security headers; `/admin` 404; `/api/admin/*` 404; unauthenticated `/api/cart` 401; cross-origin login 403
- Local production checkout runtime checks — COD `PENDING`, duplicate COD/CARD idempotency, missing-key `400`, failed CARD `402` with stock/coupon restore and cart retention, failed-key retry `409`, successful CARD `SUCCESS`, success-page guards, own-order history, print-hidden controls, cross-site checkout `403`, unauthenticated checkout `401`
- `npm audit --omit=dev` — 0 vulnerabilities

Not verified:

- Full checkout against the configured database (migration is applied, but no end-to-end production order was written)
- Real payment-gateway behavior, refunds, webhooks, and PCI handling
- Load, browser-driven visual checks, and backup/restore drills

---

## 12. Deployment

1. Set environment variables in Vercel: `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`.
2. Apply migrations from a trusted environment with `DIRECT_URL` set: `npx prisma migrate deploy`.
3. Optionally seed catalog data with `SEED_MODE=production npm run db:seed`.
4. Deploy the Next.js app. Vercel runs `postinstall`/`prisma generate`; migrations are not applied during the build.
5. Back up the database before migrations or any destructive operation.

---

## 13. Limitations

- Simulated payments only; no gateway, refunds, or webhooks.
- No admin/back-office UI or API.
- No email/SMS notifications, password reset, or email verification.
- Per-instance in-memory rate limiting only.
- No CSP.
- No CI workflow.
- Demo users and demo orders were removed from the configured database on 2026-12-11 after verified backups. One QA test customer (`qa@67croissants.local`) remains with a unique password stored outside the repository; remove or rotate it after validation.
- The order-idempotency migration is applied, but checkout has not been exercised end-to-end against the live database.
