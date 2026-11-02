# 67Croissants — Engineering Specification

| Field | Value |
|-------|-------|
| **Document** | `spec.md` |
| **Status** | Living specification derived from the repository as of the documentation overhaul |
| **Scope** | Application code, data model, APIs, auth, seed, deployment, and operations present in this repo |
| **Assumptions** | Local `.env` targets a Neon PostgreSQL database; production is deployed at `https://67croissants.vercel.app/`; `prisma migrate status` reports schema up to date; no CI workflows or automated tests exist in-repo |
| **Related** | [README.md](./README.md) · [LICENSE](./LICENSE) · `prisma/schema.prisma` |

**Legend for implementation status**

| Label | Meaning |
|-------|---------|
| **Implemented & verified** | Present in code; confirmed by typecheck, build, migration status, or DB inspection during this audit |
| **Implemented but not verified** | Present in code; not exercised end-to-end in this audit (e.g. full checkout against live DB) |
| **Partially implemented** | Exists with known gaps or incorrect behavior |
| **Not implemented** | Absent from the codebase |
| **Proposed** | Future requirement; not present |

---

## 1. Purpose, scope, and assumptions

### 1.1 Purpose

This specification records the **actual** behavior of 67Croissants so engineers can reason about the system without re-deriving it from UI labels or outdated README claims. It is not a product pitch.

### 1.2 In scope

- Next.js App Router application (`app/`), components, client stores, libraries
- Prisma schema, single SQL migration, seed workflow
- HTTP route handlers under `app/api/**`
- Authentication, authorization, checkout/payment demo path
- Environment configuration and Vercel-oriented deployment steps

### 1.3 Out of scope

- Real payment gateway contracts (only the demo abstraction exists)
- Third-party analytics, email, SMS, or logistics providers
- Infrastructure not referenced by the repo (no Docker, K8s, or CI files)

### 1.4 Assumptions

1. Production/demo hosting is expected to use Neon PostgreSQL (schema `directUrl` → `DIRECT_URL`).
2. Repository origin is `https://github.com/gitcasino/67croissants.git` (account identity is independent of copyright holder **Rahul Krishna R.**).
3. Working tree `.env` was present during audit; secrets are never recorded here.
4. Database target during audit: PostgreSQL on Neon (`neondb`), migration `20260831144911_init` applied, **0 rows in all application tables** at audit start; additive demo seed applied later (see §17 acceptance criteria, 2026-11-01).

---

## 2. Product overview

### 2.1 Goals

- Deliver an end-to-end online grocery shopping experience: browse → cart → checkout → order tracking
- Provide operational tooling for catalog, inventory, fulfilment, and lightweight analytics
- Keep the stack simple: one Next.js app, one Postgres database, no external services required to run

### 2.2 Non-goals (current)

- Real money movement, PCI-compliant card handling, or payment webhooks
- Multi-tenant stores, multi-currency, or tax engine beyond a fixed 5% demo tax
- Native mobile apps; offline-first PWA
- Automated E2E/CI pipelines (not present)

### 2.3 Intended users

- **Customers** — shop and manage personal orders
- **Administrators** — maintain catalog and fulfilment state

---

## 3. Existing functionality & verification status

| Area | Status | Evidence |
|------|--------|----------|
| Homepage, shop, product, categories, search | Implemented & verified (code + typecheck) | `app/(customer)/**`, `lib/services/products.ts` |
| Cart drawer/page + localStorage + server sync | Implemented but not verified live | `store/cart-store.ts`, `app/api/cart/route.ts` |
| Wishlist | Implemented but not verified live | `app/api/wishlist/route.ts`, `store/wishlist-store.ts` |
| Checkout wizard UI | Implemented but not verified live | `app/(customer)/checkout/page.tsx` |
| Order creation + atomic stock decrement | Implemented but not verified live | `lib/services/orders.ts` `createOrderFromCart` |
| Demo payment (UPI/Card/COD) | Implemented & verified (code review) | `lib/services/payment.ts` |
| Coupon validate API | Implemented but not verified live | `app/api/coupons/validate/route.ts` |
| Auth register/login/logout | Implemented & verified (code) | `app/api/auth/*`, `lib/auth.ts` |
| Session cookie JWT | Implemented & verified (code) | `lib/auth.ts` |
| Admin layout guard + admin APIs `403` | Implemented & verified (code) | `app/admin/layout.tsx`, all `app/api/admin/**` |
| Admin product/category/coupon/offer CRUD | Implemented but not verified live | `app/api/admin/{products,categories,coupons,offers}/*` |
| Admin orders list/detail/status update | Implemented but not verified live | `app/api/admin/orders/*` |
| Admin inventory/customers/delivery/reports pages | Implemented (RSC reads) | `app/admin/*` |
| Admin settings persistence | **Not implemented** (static UI) | `app/admin/settings/page.tsx` |
| Automated tests | **Not implemented** | no test script/runner in `package.json` |
| CI workflows | **Not implemented** | no `.github/workflows` |
| Seed idempotent catalog + env-gated demo | Implemented & verified (script + seed executed on Neon 2026-11-01, idempotent re-run stable) | `prisma/seed.ts` |
| Seed wipe-all `deleteMany` of production data | **Removed** in favor of upserts | previous destructive path replaced |

### 3.1 Known functional defects (from code audit)

1. Admin product edit form initializes `sku: ""` while API requires SKU → edit often forces re-entry of SKU (`components/admin/product-form.tsx`).
2. `/admin/inventory` deep-link `?edit=` is not read by products page (dead link).
3. Order detail page does not refresh after status change (`onUpdated={() => {}}`).
4. `GET /api/admin/orders` with non-numeric `page` can yield `NaN` skip → 500 (no try/catch on GET).
5. Reports “Top Categories by Revenue” aggregates **products**, not categories; coupon table may show raw IDs depending on join.
6. Reports revenue series includes cancelled orders (noted in UI subtitle).
7. Order PATCH accepts any status transition; cancel does not restore stock or adjust payment status.
8. ~~Failed non-COD payment marks order cancelled **after** stock was already decremented; stock is not restored in that path.~~ **Resolved:** the checkout failure path now restores stock and releases coupon usage in the same transaction as the cancel (`app/api/checkout/route.ts`); the Payment row records `metadata.failureReason`.
9. Delivery agent cannot be cleared once set via API (`deliveryAgent || undefined`).
10. Admin Settings page values are hardcoded and can drift from `lib/services/orders.ts` constants.
11. No global `middleware.ts` — every new admin handler must remember `requireAdmin`.
12. Unbounded list endpoints (products/categories/coupons/offers/customers) and full-table report scans.
13. ~~Customer order detail page rendered only its shell in **production builds**: the print control passed `onClick={() => window.print()}` from the Server Component into `Button`/Radix `Slot` (a client boundary), which Next rejects during flight serialization (digest `2502386264`, reproduced at `HEAD` `5eae2d8`; dev mode tolerated it, masking the defect).~~ **Resolved:** print control extracted to `components/orders/print-button.tsx` (`"use client"`); prod build verified to render full order + payment content.

---

## 4. Functional requirements (by subsystem)

Status labels refer to §3.

### 4.1 Catalog (FR-CAT)

| ID | Requirement | Status |
|----|-------------|--------|
| FR-CAT-01 | List active categories ordered by `sortOrder` with active product counts | Implemented |
| FR-CAT-02 | List/filter products by category slug, search (name/brand/category name), price range, min rating, discount, in-stock, featured/popular/new | Implemented |
| FR-CAT-03 | Sort by featured, price asc/desc, rating, newest, name | Implemented |
| FR-CAT-04 | Product detail by unique slug including inventory and category | Implemented |
| FR-CAT-05 | Related products (same category, active, excluding self) | Implemented |
| FR-CAT-06 | Soft availability via `Product.isActive` (inactive excluded from storefront queries with `activeOnly`) | Implemented |

### 4.2 Cart & wishlist (FR-CART)

| ID | Requirement | Status |
|----|-------------|--------|
| FR-CART-01 | Client cart in localStorage keyed `67croissants-cart` | Implemented |
| FR-CART-02 | For authenticated users, `GET/PUT /api/cart` persists server cart; PUT replaces items after validating each productId | Implemented |
| FR-CART-03 | Wishlist toggle add/remove with per-user singleton wishlist | Implemented |
| FR-CART-04 | Quantity bounds 1–99 client-side; server accepts `quantity` int 1–100 via `cartItemSchema` | Implemented |

### 4.3 Checkout & orders (FR-ORD)

| ID | Requirement | Status |
|----|-------------|--------|
| FR-ORD-01 | Authenticated checkout requires address owned by user, delivery option enum, payment method enum | Implemented |
| FR-ORD-02 | Line totals from current product prices; reject inactive products; require stock ≥ quantity | Implemented |
| FR-ORD-03 | Coupon optional: validated for active, expiry, minOrder, maxUsage, once per user | Implemented |
| FR-ORD-04 | Delivery fee: free if (subtotal − coupon) ≥ 499 else STANDARD 39 / EXPRESS 79 / SCHEDULED 29 | Implemented |
| FR-ORD-05 | Tax = 5% of (subtotal − coupon), rounded to 2 dp | Implemented |
| FR-ORD-06 | Single transaction: conditional stock decrement, order + items, couponUsage + usedCount++, clear cart | Implemented |
| FR-ORD-07 | Payment after order creation; demo provider; failure → paymentStatus FAILED + status CANCELLED (non-COD) **and stock restored + coupon usage released**; failure reason stored in `Payment.metadata.failureReason` | Implemented |
| FR-ORD-08 | Customer order list and detail scoped to `userId` | Implemented |
| FR-ORD-09 | Order number unique (`FM-…`) via `generateOrderNumber()` | Implemented |

### 4.4 Authentication (FR-AUTH)

| ID | Requirement | Status |
|----|-------------|--------|
| FR-AUTH-01 | Register: name, email unique, optional phone, password ≥ 6; always `Role.CUSTOMER` | Implemented |
| FR-AUTH-02 | Login: email + bcrypt compare; generic 401 on failure | Implemented |
| FR-AUTH-03 | Session: signed JWT cookie, HS256, 7d, httpOnly, sameSite lax, secure in production | Implemented |
| FR-AUTH-04 | Logout deletes cookie | Implemented |
| FR-AUTH-05 | Password change verifies current password | Implemented |
| FR-AUTH-06 | Admin elevation only via DB role or gated seed (`SEED_DEMO_ADMIN`) | Implemented |

### 4.5 Administration (FR-ADM)

| ID | Requirement | Status |
|----|-------------|--------|
| FR-ADM-01 | Admin UI requires ADMIN session (layout redirect) | Implemented |
| FR-ADM-02 | Admin APIs return 403 if not ADMIN | Implemented |
| FR-ADM-03 | Product CRUD with nested inventory upsert; discountPct derived | Implemented |
| FR-ADM-04 | Category CRUD; delete blocked if products exist | Implemented |
| FR-ADM-05 | Order list filter/search/page; status PATCH + optional agent when OUT_FOR_DELIVERY | Implemented (no transition rules) |
| FR-ADM-06 | Coupon CRUD with unique code | Implemented |
| FR-ADM-07 | Offer CRUD (title, discount, window, active); category/product targeting **not** exposed via API | Partially implemented |
| FR-ADM-08 | Inventory / customers / delivery / reports read models | Implemented (reports labeling issues) |
| FR-ADM-09 | Settings persistence | **Not implemented** |

### 4.6 Offers (FR-OFF)

| ID | Requirement | Status |
|----|-------------|--------|
| FR-OFF-01 | Active offers within date window listed for homepage | Implemented |
| FR-OFF-02 | Offer linked to optional coupon and category/product join tables | Schema implemented; storefront uses category link for CTA |
| FR-OFF-03 | OfferUsage model exists | Schema only; not written by checkout path |

---

## 5. Non-functional requirements

| Area | Requirement | Status |
|------|-------------|--------|
| **Security — secrets** | No secrets in Git; `.env` ignored | Implemented & verified (`.gitignore`) |
| **Security — passwords** | bcrypt cost 10; no plaintext storage | Implemented |
| **Security — sessions** | Signed HTTP-only cookies; role checked server-side | Implemented |
| **Security — authorization** | Admin routes/APIs gated | Implemented (per-handler; no middleware) |
| **Security — injection** | Prisma parameterization + Zod on mutating APIs | Implemented |
| **Security — rate limiting** | — | Not implemented (proposed) |
| **Security — CSRF** | SameSite=Lax only | Partial (no explicit CSRF tokens) |
| **Reliability — transactions** | Checkout stock+order in `$transaction` | Implemented |
| **Reliability — migrations** | Prisma migrate + lock file | Implemented |
| **Reliability — backups** | — | Not automated in repo (Neon platform PITR proposed) |
| **Maintainability — types** | `strict` TypeScript | Implemented; typecheck passes |
| **Maintainability — lint** | `next/core-web-vitals` | Implemented |
| **Maintainability — tests** | — | Not implemented (proposed) |
| **Performance — indexes** | Email, slug, status, FK indexes in migration | Implemented |
| **Performance — pagination** | Admin orders paginated (20/page) | Implemented |
| **Performance — unbounded lists** | Admin product/category/coupon/offer/customer lists | Partial |
| **Performance — images** | Local 800×800 WebP photos (license-verified, §12.4) + SVG fallback + `next/image` with `onError` placeholder | Implemented |
| **Accessibility — semantic UI** | Radix primitives, labels in forms | Partial (not audited with a11y tools) |
| **Observability — logging** | `console.error` on API catch; Prisma error logs | Partial |
| **Observability — metrics/tracing** | — | Not implemented (proposed) |

---

## 6. Architecture

### 6.1 Component diagram

```mermaid
flowchart TB
  subgraph Browsers
    CustomerUI["Customer storefront"]
    AdminUI["Admin panel"]
  end

  subgraph NextApp["Next.js 14 application"]
    Layouts["Layouts: root / (customer) / admin"]
    Pages["Server & client pages"]
    APIs["Route handlers app/api/**"]
    AuthMod["lib/auth"]
    Services["lib/services"]
    Validation["lib/validation (Zod)"]
    Stores["Zustand stores"]
  end

  subgraph Data["PostgreSQL via Prisma"]
    Schema["schema.prisma"]
    Migrations["migrations/"]
    Seed["seed.ts (idempotent)"]
  end

  CustomerUI --> Pages
  AdminUI --> Pages
  Layouts --> AuthMod
  Pages --> APIs
  Pages --> Services
  APIs --> Validation
  APIs --> AuthMod
  APIs --> Services
  Services --> Schema
  Pages --> Schema
  AuthMod --> Schema
  Stores -.->|"fetch"| APIs
  Seed --> Schema
  Migrations --> Schema
```

### 6.2 Checkout data flow

```mermaid
sequenceDiagram
  participant C as Client
  participant API as POST /api/checkout
  participant O as createOrderFromCart
  participant P as processPayment
  participant DB as PostgreSQL

  C->>API: checkout + payment fields
  API->>API: requireAuth + Zod
  API->>O: createOrderFromCart
  O->>DB: read cart+inventory
  O->>DB: $transaction (decrement stock, order, items, coupon, clear cart)
  O-->>API: order
  API->>P: processPayment(demo)
  P->>DB: insert Payment
  alt payment failed and not COD
    API->>DB: $transaction (order → CANCELLED / FAILED, restore stock, release coupon usage)
    P->>DB: Payment (status FAILED, metadata.failureReason)
    API-->>C: 402
  else success
    API->>DB: paymentStatus SUCCESS
    API-->>C: 200 order summary
  end
```

---

## 7. Technology stack (verified)

| Component | Version | Responsibility |
|-----------|---------|----------------|
| next | 14.2.21 | App Router, RSC, route handlers, build |
| react / react-dom | 18.3.1 | UI runtime |
| typescript | 5.9.3 (range `^5.7.3`) | Type system (`strict`) |
| @prisma/client / prisma | 5.22.0 | ORM + migrations |
| tailwindcss | 3.4.19 | Styling |
| jose | 5.10.0 | JWT sign/verify |
| bcryptjs | 2.4.3 | Password hashing |
| zod | 3.25.76 | Request validation |
| zustand | 5.0.15 | Client cart/wishlist/ui state |
| recharts | — | Admin charts |
| lucide-react | — | Icons |
| framer-motion | — | Motion |
| sonner | — | Toasts |
| eslint-config-next | 14.2.21 | Lint |

Runtime: Node.js 20.x. Database: PostgreSQL (Neon). Hosting target: Vercel-compatible Next server.

---

## 8. Data model

### 8.1 Entity inventory (19 models)

| Model | Purpose | Key constraints |
|-------|---------|-----------------|
| User | Accounts | `email` unique; `role` CUSTOMER\|ADMIN |
| Address | Ship-to | FK user CASCADE; used by Order RESTRICT |
| Category | Taxonomy | `name`, `slug` unique |
| Product | Catalog | `slug` unique; FK category RESTRICT |
| Inventory | Stock | `productId` unique; `sku` unique; FK product CASCADE |
| Cart / CartItem | Server cart | cart `userId` unique; item (cartId, productId) unique |
| Wishlist / WishlistItem | Server wishlist | same pattern |
| Order | Purchase header | `orderNumber` unique; FK user/address RESTRICT |
| OrderItem | Line snapshot | FK order CASCADE; FK product RESTRICT |
| Payment | Payment record | `transactionId` unique; FK order CASCADE; FK user RESTRICT; `metadata` JSON carries `{demo:true, source, method[, failureReason]}` |
| Coupon | Promo | `code` unique |
| CouponUsage | Redeem log | `orderId` unique |
| Offer | Campaign | optional FK coupon SET NULL |
| CategoryOnOffer / ProductOffer | Targeting | composite PKs; CASCADE |
| OfferUsage | Campaign redeem log | FK offer CASCADE; FK user RESTRICT |

Enums: `Role`, `OrderStatus`, `PaymentStatus`, `PaymentMethod`, `DeliveryOption`.

### 8.2 Ownership & deletion semantics

- **User-owned personal data:** Address, Cart(+items), Wishlist(+items) cascade with user.
- **Order graph:** Order ← OrderItem (cascade), Payment (cascade), CouponUsage (order FK). Deleting a User with orders fails (RESTRICT) until orders are handled.
- **Catalog:** Product delete RESTRICT if referenced by OrderItem (preserves history); Inventory cascades with product.
- **Offers:** join rows cascade with offer or target entity.

### 8.3 Migration history

| Migration | Contents |
|-----------|----------|
| `20260831144911_init` | All enums, tables, indexes, FKs as in schema |

`prisma migrate status` → **Database schema is up to date** (verified during audit).

---

## 9. Authentication & authorization requirements

| Requirement | Implementation |
|-------------|----------------|
| Credential store | `User.passwordHash` bcrypt |
| Session | Cookie `67croissants_session` = JWT `{userId,email,name,role}` |
| Verification | `jwtVerify` + DB lookup of user for current identity |
| Customer boundary | Own cart/wishlist/orders/addresses/profile only (`userId` filters) |
| Admin boundary | `role === "ADMIN"`; layout redirect; API 403 |
| Privilege escalation via API | Not possible through register (always CUSTOMER) |
| Session lifetime | 7 days; no refresh token; no server-side revoke list |

**Open question:** operational procedure for creating the first production admin is intentionally manual/gated (`SEED_DEMO_ADMIN`); no super-admin bootstrap endpoint exists.

---

## 10. API inventory

Base: same-origin `app/api`. Auth via session cookie unless noted. Errors: JSON `{ error: string }` with typical status 400/401/403/404/409/402/500.

### 10.1 Public / customer

| Method | Path | Auth | Request | Success | Validation / errors |
|--------|------|------|---------|---------|---------------------|
| POST | `/api/auth/register` | No | `{name,email,phone?,password}` | 201 user | Zod; 409 duplicate |
| POST | `/api/auth/login` | No | `{email,password}` | 200 user | Zod; 401 |
| POST | `/api/auth/logout` | Optional | — | 200 `{success}` | — |
| GET | `/api/cart` | Yes | — | `{items[]}` | 401 |
| PUT | `/api/cart` | Yes | `{items:[{productId,quantity}]}` | `{success}` | 401; invalid items skipped |
| GET | `/api/wishlist` | Yes | — | `{items[]}` | 401 |
| POST | `/api/wishlist` | Yes | `{productId}` | `{inWishlist}` | 400/404 |
| GET | `/api/orders` | Yes | — | `{orders[]}` | 401 |
| GET | `/api/orders/[id]` | Yes | — | `{order}` | 401/404 |
| GET | `/api/addresses` | Yes | — | `{addresses[]}` | 401 |
| POST | `/api/addresses` | Yes | address object | 201 address | Zod 400 |
| PATCH | `/api/addresses/[id]` | Yes | partial address | `{address}` | 401/404 |
| DELETE | `/api/addresses/[id]` | Yes | — | `{success}` | 401/404 |
| POST | `/api/coupons/validate` | Yes | `{code,subtotal}` | discount info | 400 |
| POST | `/api/checkout` | Yes | checkout + payment fields | order summary | 400/401/402/500 |
| PATCH | `/api/account/settings` | Yes | `{name,phone?}` | `{user}` | Zod |
| POST | `/api/account/password` | Yes | `{currentPassword,newPassword}` | `{success}` | Zod; 400 wrong current |

### 10.2 Admin (`requireAdmin` → 403)

| Method | Path | Behavior |
|--------|------|----------|
| GET | `/api/admin/products` | List + category + inventory + orderItem count; `search`, `categoryId` |
| POST | `/api/admin/products` | Create product + inventory |
| PATCH | `/api/admin/products/[id]` | Full product update (not partial) |
| DELETE | `/api/admin/products/[id]` | Hard delete (fails if FK restrict) |
| GET | `/api/admin/orders` | Paginated list; `status`, `search`, `page` |
| PATCH | `/api/admin/orders/[id]` | `{status, deliveryAgent?}` — no transition validation |
| GET/POST | `/api/admin/categories` | List / create |
| PATCH/DELETE | `/api/admin/categories/[id]` | Update / delete if no products |
| GET/POST | `/api/admin/coupons` | List / create (409 on dup code) |
| PATCH/DELETE | `/api/admin/coupons/[id]` | Update (code immutable) / delete |
| GET/POST | `/api/admin/offers` | List / create (limited fields) |
| PATCH/DELETE | `/api/admin/offers/[id]` | Update / delete |

**Not present:** admin APIs for inventory CRUD, customers, delivery assignment as a resource, reports export, settings.

---

## 11. Core user journeys

| Journey | Path | Status |
|---------|------|--------|
| Register | `/register` → POST register → session cookie | Implemented |
| Login | `/login` → POST login → session | Implemented |
| Browse home | `/` RSC: popular, featured, categories, offers | Implemented |
| Search/filter | `/shop`, `/search`, `/category/[slug]` | Implemented |
| Product details | `/product/[slug]` | Implemented |
| Add to cart | Client store ± server sync | Implemented |
| Wishlist | `/wishlist` + API toggle | Implemented |
| Checkout | `/checkout` → POST checkout | Implemented (demo payment) |
| Orders | `/orders`, `/orders/[id]` | Implemented |
| Account | `/account`, addresses, settings | Implemented |
| Admin login | same login with ADMIN role → `/admin` | Implemented |
| Admin fulfilment | `/admin/orders`, status updates, `/admin/delivery` | Implemented |
| Admin analytics | `/admin`, `/admin/reports` | Partial (known issues §3.1) |

---

## 12. Database migration, seed, backup, retention

### 12.1 Migrations

- Source of truth: `prisma/migrations/**`
- Apply: `npx prisma migrate deploy` (all environments)
- Dev create: `npx prisma migrate dev` only when intentionally adding migrations
- Avoid: unreviewed `db push`, `migrate reset` on shared/prod

### 12.2 Seed (`prisma/seed.ts`)

| Aspect | Behavior |
|--------|----------|
| Idempotency | Fixed `seed_*` IDs + upserts on natural keys |
| Images | Local `/images/...` only: license-verified WebP photos via `prisma/product-images.ts` when available, else the original SVG illustration fallback (see §12.4) |
| Passwords | bcrypt only |
| Demo data gate | `SEED_DEMO_DATA` (auto-true only if 0 users) |
| Admin gate | `SEED_DEMO_ADMIN=true` required |
| Orders | Created only if demo order numbers are absent (fast-path otherwise) |
| Payments | One row per demo order; `provider=67croissants-demo`; `metadata={demo:true, source:"seed", method}`; amounts equal `Order.total`; re-run fills `metadata` only where NULL |
| Coupon usage | One `CouponUsage` per coupon-bearing demo order (`orderId` unique); `Coupon.usedCount` re-synced to the usage count |
| Destructive wipe | **Not used** (no blanket `deleteMany` of catalog/users) |

### 12.3 Backup & restore

| Item | Status |
|------|--------|
| Automated in-repo backups | Not implemented |
| Recommended | Neon native backups / PITR; logical `pg_dump` before risky ops |
| Restore | Platform restore or `pg_dump`/`pg_restore` (runbook §19) |
| Retention of PII | No automated purge job (proposed: policy for abandoned accounts) |

### 12.4 Product imagery assets & licensing

| Aspect | Detail |
|--------|--------|
| Source | Wikimedia Commons API only (images served from the stable `thumb.wikimedia.org` CDN, then downloaded to local `public/images/products/`) |
| License policy | **Allowed:** CC0, Public domain / PD mark, CC BY (attribution kept in `IMAGERY.md`). **Excluded by policy:** CC BY-SA (ShareAlike), ND (NoDerivatives), NC (NonCommercial) |
| Coverage | 74 active products: **62 license-verified photographs**, **12 deliberate SVG illustration fallbacks** |
| Candidate review | 381 candidates fetched across all 74 products, every one with license/author metadata; each product reviewed visually via contact sheets; **no source file used for more than one product** |
| Mapping | `prisma/product-images.ts` (slug → local WebP path), applied by the seed; products absent from the map keep their original `/images/products/<slug>.svg` illustration |
| Processing | 800×800 square center-crop, EXIF-orient, uniform grade → WebP q75 (62 files, ~4.0 MB total, avg ~65 KB); served through `next/image` |
| Credits | `IMAGERY.md` — **required attribution for the 24 CC BY picks**; keep this file with the repo |
| Placeholder fix | `ProductImage` `onError` still falls back to `/images/fallback-product.svg`; SVG paths bypass the optimizer (Next renders them unoptimized), WebP paths are optimized |

**Deliberate fallbacks (12)** — no eligible license-clean photo of the actual product:

| Slug | Reason |
|------|--------|
| `aashirvaad-atta` | Only vintage wrong-brand flour sacks / warehouse photos |
| `bananas-elakkai` | Single candidate: early-20th-century archival loading photo |
| `button-mushrooms` | Only 1904 cultivation engravings |
| `chana-dal` | Candidates were rasgulla and a masoor-dal meal — wrong product |
| `countryside-curd` | Single candidate: lifestyle breakfast shot, not the product |
| `haldiram-bhujia` | Single candidate: festive snack platter, not bhujia |
| `kissan-ketchup` | Candidates show Heinz bottles (wrong brand) |
| `lizol-floor-cleaner` | Wrong-brand car-care / water-treatment cleaning shots |
| `moong-dal` | Whole green mung + sprouts — not split moong dal |
| `parle-g-biscuits` | Generic tea biscuits; none identifiable as Parle-G |
| `rohu-fish` | Single candidate: scientific illustration plate |
| `silver-onion` | Ceramic figurine / faience artwork, not produce |

### 12.5 Data classification for operations (audit snapshot)

At audit time all counts were **0** (empty application tables on Neon). Classification for future resets:

| Class | Tables | Notes |
|-------|--------|-------|
| **Preserve (schema)** | all tables, enums, indexes, FKs | Never drop schema in data reset |
| **Canonical catalog** | Category, Product, Inventory, Coupon*, Offer*, CategoryOnOffer, ProductOffer | Seed/upsert; do not wipe casually |
| **User-generated** | User (demo), Address, Cart*, Wishlist*, Order*, Payment, CouponUsage, OfferUsage | Delete only under approved reset scope |
| **Demo-only** | Rows with `seed_*` ids or `@67croissants.local` / `example.com` emails | Safe to replace in demo |

---

## 13. Environment & deployment architecture

### 13.1 Environment variables

See README table. Required at runtime: `DATABASE_URL`, `AUTH_SECRET`; `DIRECT_URL` required for CLI migrate; `NEXT_PUBLIC_APP_URL` required for absolute URL helpers (production: `https://67croissants.vercel.app`; local: `http://localhost:3000`).

### 13.2 Deployment

- **Production URL:** `https://67croissants.vercel.app/`
- **Target:** Vercel (or any Node host running `next build` + `next start`)
- **Build:** `npm run build` (postinstall `prisma generate`)
- **Migrations:** manual/CI `prisma migrate deploy` — not automatic on Vercel
- **`NEXT_PUBLIC_APP_URL`:** production `https://67croissants.vercel.app` · local `http://localhost:3000`
- **Environment split:** dev/staging/prod Neon branches each with own URL + `AUTH_SECRET`
- **Config files present:** `next.config.js`, `tsconfig.json`, `.eslintrc.json`, `tailwind.config.ts`
- **Config files absent:** `vercel.json`, Dockerfile, CI workflows

### 13.3 Runtime topology

```mermaid
flowchart LR
  Vercel["Vercel / Node host"] --> Next["Next.js server"]
  Next --> Neon["Neon Postgres (pooled)"]
  CLI["Dev machine / migrate job"] --> NeonD["Neon Postgres (direct)"]
  Next --> Assets["public/ + CDN images optional"]
```

---

## 14. Security considerations & threat model

| Threat / concern | Current control | Residual risk |
|------------------|-----------------|---------------|
| Credential stuffing | Generic login errors; bcrypt | No rate limit |
| Session theft | httpOnly + secure(prod) + signed JWT | XSS elsewhere; no revoke list |
| Privilege escalation | Register → CUSTOMER; admin APIs check role | Missing middleware defense-in-depth |
| SQL injection | Prisma | Low |
| Mass assignment | Zod allow-lists on most APIs; address PATCH spreads body after owner check | Address PATCH does not re-validate Zod schema (possible extra fields) |
| Payment fraud | Demo only; no real money | Must not go live as-is |
| Secret leak | gitignore `.env` | Operator error on deploy |
| Admin bootstrap abuse | Seed flag default false | Known demo password if flag misused in prod |
| DoS / scraping | None | Proposed rate limiting |
| Data exposure in errors | Generic messages on 500; console.error server-side | Ensure logs not public |

**Production data safety rule:** any destructive SQL or seed wipe requires backup verification + explicit human approval (process used for this audit).

---

## 15. Testing strategy & verification status

| Level | Status |
|-------|--------|
| Unit tests | Not implemented |
| Integration tests | Not implemented |
| E2E tests | Not implemented |
| Typecheck | **Run: pass** (`npm run typecheck`) |
| Lint | Configured; run during QA phase |
| Build | Run during QA phase |
| Migration status | **Verified:** up to date |
| Seed dry logic | Idempotent design reviewed; execution gated on approval |
| Manual QA checklist | Recommended: register → browse → cart → checkout demo → admin status update |

**Proposed test plan (priority order):**

1. Auth API integration tests (register/login/session)
2. `validateCoupon` + `createOrderFromCart` unit tests (fees, stock, coupon edges)
3. Admin authorization matrix (401/403/200)
4. Playwright smoke: home, shop, product, checkout happy path (demo)

---

## 16. Known limitations & technical debt

Collected from §3.1 and architecture review:

1. Admin Settings not persisted.
2. Order state machine unconstrained; **admin** cancel side effects still incomplete (admin PATCH cancel does not restore stock, release coupon, or adjust payment status — the customer payment-failure path does).
3. ~~Payment failure stock leak (decrement without restore).~~ Resolved for the checkout failure path (see §3.1 item 8).
4. Product form SKU edit UX bug; dead inventory edit deep-link.
5. Reports accuracy/labeling issues; cancelled orders in revenue.
6. Unbounded admin queries; Node-side 12-month aggregation.
7. No tests/CI; no middleware auth layer.
8. Delivery agent free-text; agent not clearable via API.
9. Offer admin API cannot set banner/coupon/targeting though schema supports it.
10. Dual coupon usage counters (`usedCount` vs `_count.usages`): real checkout keeps them in sync in one transaction; the seed re-syncs `usedCount` from usage rows (`syncDemoCouponCounts`).
11. `DiscountPct` stored and also derivable from mrp/price — dual source of truth.
12. Float money columns (`DOUBLE PRECISION`) rather than fixed-point numeric.
13. No inventory reservation between cart and checkout (race until transaction).
14. Email uniqueness case handling: register lowercases; login lowercases — seed uses lowercase consistently.
15. Product imagery: 12 of 74 products keep the generic SVG illustration (no license-clean photo of the actual product found — §12.4); `IMAGERY.md` attribution for the 24 CC BY sources must travel with any fork/mirror of the repo.

---

## 17. Acceptance criteria for the existing project

The current codebase is acceptable as a **demo / portfolio / staging** system when:

- [x] `npm run typecheck` exits 0
- [x] `npm run lint` exits 0 (or only pre-existing warnings documented)
- [x] `npm run build` succeeds
- [x] `prisma migrate status` reports up to date
- [x] README and this spec match implemented APIs and stack versions
- [x] No secrets committed
- [x] Seed does not create admin without explicit flag
- [x] Product imagery: 62/74 active products serve license-verified local WebP (`IMAGERY.md` attribution; 12 deliberate SVG fallbacks — §12.4)
- [x] Additive demo seed executed on Neon `neondb` with `SEED_DEMO_DATA=true`, `SEED_DEMO_ADMIN=false` (2026-11-01); idempotent re-run verified (counts + stable IDs unchanged)
- [ ] Checkout happy path manually verified against a seeded DB *(still pending manual QA)*
- [ ] Admin fulfilment path manually verified *(still pending manual QA)*

**Not accepted for real production payments or real customer PII** until payment provider, rate limiting, order side-effect fixes, and test coverage land.

---

## 18. Proposed future improvements

| Priority | Item | Rationale |
|----------|------|-----------|
| P0 | Enforce order status transitions | Correct fulfilment |
| P0 | Admin cancel: restore stock / release coupon / reconcile payment | Data integrity |
| P0 | Production admin bootstrap runbook (no known password) | Security |
| P1 | Automated tests + CI workflow | Regression safety |
| P1 | Rate limiting on auth/checkout | Abuse prevention |
| P1 | Fix product SKU edit + inventory deep-link | Admin UX |
| P1 | Reports revenue excludes cancelled; correct top-categories | Analytics truth |
| P2 | Admin settings persistence | Feature completeness |
| P2 | Pagination for admin catalogs | Performance |
| P2 | Numeric money types | Integrity |
| P3 | Real payments (Razorpay/Stripe) behind `payment.ts` interface | Go-live |
| P3 | Email receipts / webhooks | Ops |

---

## 19. Operational runbooks

### 19.1 Local development

```bash
# from an authorized maintainer checkout of this private repository
npm install
cp .env.example .env   # fill Neon + AUTH_SECRET; NEXT_PUBLIC_APP_URL=http://localhost:3000
npx prisma migrate deploy
SEED_DEMO_ADMIN=true npm run db:seed   # local admin fixture only — never production
npm run dev            # http://localhost:3000
```

### 19.2 Deploy application

1. Set env vars on host (pooled URL, direct URL, AUTH_SECRET, `NEXT_PUBLIC_APP_URL=https://67croissants.vercel.app` for production).
2. `npx prisma migrate deploy` from trusted environment.
3. Build/deploy Next app.
4. Smoke test login + product browse on the live URL.

### 19.3 Database migration (schema change)

1. Edit `schema.prisma`.
2. Dev: `npx prisma migrate dev --name description`.
3. Review generated SQL in `prisma/migrations/`.
4. Deploy: `npx prisma migrate deploy` against target.
5. Never skip reviewing migration SQL before prod.

### 19.4 Seed (demo)

```bash
# full demo on empty DB
SEED_DEMO_ADMIN=true npm run db:seed

# catalog only
SEED_DEMO_DATA=false npm run db:seed
```

Re-run is safe (upserts). Orders only insert when none exist.

### 19.5 Backup

```bash
# Neon: enable backups in console; for logical dump (credentials via env, not shell history):
# pg_dump "$DIRECT_URL" -Fc -f backup.dump
```

Store dumps outside Git. Verify restore into a scratch database.

### 19.6 Recovery / data reset (destructive)

1. Confirm scope (which tables delete vs preserve) in writing.
2. Take verified backup.
3. Delete only approved rows in FK-safe order (children before parents where not CASCADE).
4. Re-run seed as needed.
5. Record counts before/after.

### 19.7 Incident: leaked AUTH_SECRET

1. Rotate secret in env.
2. Restart/deploy — all sessions invalidate.
3. Audit admin users.

---

## 20. Glossary & references

| Term | Meaning |
|------|---------|
| Pooled URL | Neon connection through pooler for runtime |
| Direct URL | Unpooled connection for migrations (`directUrl`) |
| Demo payment | Simulated gateway in `lib/services/payment.ts` |
| RSC | React Server Component |
| Seed id | Stable `seed_*` primary key used for upserts |

### Key files

| Path | Role |
|------|------|
| `prisma/schema.prisma` | Data model |
| `prisma/migrations/20260831144911_init/migration.sql` | DDL |
| `prisma/seed.ts` | Idempotent demo seed |
| `lib/auth.ts` | Session + guards |
| `lib/services/orders.ts` | Checkout domain logic |
| `lib/services/payment.ts` | Demo payments |
| `lib/validation/index.ts` | Zod schemas |
| `app/api/**` | HTTP API |
| `app/admin/layout.tsx` | Admin gate |
| `README.md` | Operator-facing docs |
| `LICENSE` | Proprietary — Rahul Krishna R. |

---

*End of specification. Update this document when implementation status changes.*
