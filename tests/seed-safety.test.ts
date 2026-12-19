import { PrismaClient } from "@prisma/client";
import { test } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";

const REPO_CWD = process.cwd();
const ISOLATED_PORT = "55432";
const ISOLATED_DB = "croissants_test";

function assertIsolatedDbUrl(url: string): void {
  try {
    const u = new URL(url);
    if (u.hostname !== "127.0.0.1") throw new Error(`host ${u.hostname}`);
    if (String(u.port) !== ISOLATED_PORT) throw new Error(`port ${u.port}`);
    if (u.pathname !== `/${ISOLATED_DB}`) throw new Error(`pathname ${u.pathname}`);
  } catch {
    throw new Error(
      `TEST_DATABASE_URL must point at isolated PostgreSQL on localhost:${ISOLATED_PORT}/${ISOLATED_DB}, got: ${url}`
    );
  }
}

// Set the isolated DB URL once (never falls back to prod)
const DB_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:55432/croissants_test?schema=public";
assertIsolatedDbUrl(DB_URL);
process.env.DATABASE_URL = DB_URL;

/* ----- Helper: create a PrismaClient, connect, run a callback, disconnect ----- */
async function withPrisma<T>(fn: (prisma: PrismaClient) => Promise<T>): Promise<T> {
  const prisma = new PrismaClient({ datasources: { db: { url: DB_URL } } });
  try {
    await prisma.$connect();
    return await fn(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

// ----- Test 1: production mode never creates users, addresses, carts, wishlists or orders -----
test('production mode never creates users, addresses, carts, wishlists or orders', async () => {
  const prisma = new PrismaClient({ datasources: { db: { url: DB_URL } } });
  try {
    await prisma.$connect();
    // Truncate only seed‑relevant tables, preserving the catalogue
    await prisma.$executeRaw`TRUNCATE "Order", "Payment", "CouponUsage", "Address", "Cart", "Wishlist" CASCADE`;
    // Also truncate User after dependents are gone
    await prisma.$executeRaw`TRUNCATE "User" CASCADE`;
  } finally {
    await prisma.$disconnect();
  }

  // run the seed script in production mode
  execSync('node --import tsx prisma/seed.ts', {
    cwd: REPO_CWD,
    env: { ...process.env, SEED_MODE: 'production', TEST_DATABASE_URL: DB_URL },
  });

  const result = await withPrisma(async (prisma) => ({
    userCount: await prisma.user.count(),
    orderCount: await prisma.order.count(),
    addressCount: await prisma.address.count(),
    cartCount: await prisma.cart.count(),
    wishlistCount: await prisma.wishlist.count(),
  }));

  assert.equal(result.userCount, 0);
  assert.equal(result.orderCount, 0);
  assert.equal(result.addressCount, 0);
  assert.equal(result.cartCount, 0);
  assert.equal(result.wishlistCount, 0);
});

// ----- Test 2: development mode creates exactly one demo user and associated addresses -----
test('development mode creates exactly one demo user and associated addresses', async () => {
  const prisma = new PrismaClient({ datasources: { db: { url: DB_URL } } });
  try {
    await prisma.$connect();
    await prisma.$executeRaw`TRUNCATE "Order", "Payment", "CouponUsage", "Address", "Cart", "Wishlist" CASCADE`;
    await prisma.$executeRaw`TRUNCATE "User" CASCADE`;
  } finally {
    await prisma.$disconnect();
  }

  execSync('node --import tsx prisma/seed.ts', {
    cwd: REPO_CWD,
    env: { ...process.env, SEED_MODE: 'development', TEST_DATABASE_URL: DB_URL },
  });

  const result = await withPrisma(async (prisma) => ({
    userCount: await prisma.user.count(),
    addressCount: await prisma.address.count(),
    cartCount: await prisma.cart.count(),
    wishlistCount: await prisma.wishlist.count(),
  }));

  assert.equal(result.userCount, 1);
  assert.equal(result.addressCount, 2);          // home + office from demoAddresses
  assert.equal(result.cartCount, 1);
  assert.equal(result.wishlistCount, 1);
});

// ----- Test 3: qa mode creates all demo users, addresses, cart/wishlist and sample orders -----
test('qa mode creates all demo users, addresses, cart/wishlist and sample orders', async () => {
  const prisma = new PrismaClient({ datasources: { db: { url: DB_URL } } });
  try {
    await prisma.$connect();
    await prisma.$executeRaw`TRUNCATE "Order", "Payment", "CouponUsage", "Address", "Cart", "Wishlist" CASCADE`;
    await prisma.$executeRaw`TRUNCATE "User" CASCADE`;
  } finally {
    await prisma.$disconnect();
  }

  execSync('node --import tsx prisma/seed.ts', {
    cwd: REPO_CWD,
    env: { ...process.env, SEED_MODE: 'qa', TEST_DATABASE_URL: DB_URL },
  });

  const result = await withPrisma(async (prisma) => ({
    userCount: await prisma.user.count(),
    addressCount: await prisma.address.count(),
    cartCount: await prisma.cart.count(),
    wishlistCount: await prisma.wishlist.count(),
    orderCount: await prisma.order.count(),
  }));

  assert.equal(result.userCount, 4);
  assert.equal(result.addressCount, 5);
  assert.equal(result.cartCount, 1);
  assert.equal(result.wishlistCount, 1);
  assert.equal(result.orderCount, 40);
});

// ----- Test 4: production seed re‑run stays idempotent and does not corrupt existing QA data -----
test('production seed re‑run stays idempotent and does not alter existing QA records', async () => {
  // 1️⃣  clean production‑only state
  const prisma1 = new PrismaClient({ datasources: { db: { url: DB_URL } } });
  try {
    await prisma1.$connect();
    await prisma1.$executeRaw`TRUNCATE "Order", "Payment", "CouponUsage", "Address", "Cart", "Wishlist" CASCADE`;
    await prisma1.$executeRaw`TRUNCATE "User" CASCADE`;
  } finally {
    await prisma1.$disconnect();
  }
  execSync('node --import tsx prisma/seed.ts', {
    cwd: REPO_CWD,
    env: { ...process.env, SEED_MODE: 'production', TEST_DATABASE_URL: DB_URL },
  });

  // 2️⃣  inject pre‑existing QA data (users + addresses) – complete SQL only
  const prisma2 = new PrismaClient({ datasources: { db: { url: DB_URL } } });
  try {
    await prisma2.$connect();
    await prisma2.$executeRaw`TRUNCATE "Order", "Payment", "CouponUsage", "Address", "Cart", "Wishlist" CASCADE`;
    // Inject QA users
    await prisma2.$executeRaw`
      INSERT INTO "User" ("id", "name", "email", "passwordHash", "role", "updatedAt") VALUES
        ('user-qa-1', 'QA User 1', 'qa1@test.local', 'hashed', 'CUSTOMER', CURRENT_TIMESTAMP),
        ('user-qa-2', 'QA User 2', 'qa2@test.local', 'hashed', 'CUSTOMER', CURRENT_TIMESTAMP),
        ('user-qa-3', 'QA User 3', 'qa3@test.local', 'hashed', 'CUSTOMER', CURRENT_TIMESTAMP),
        ('user-qa-4', 'QA User 4', 'qa4@test.local', 'hashed', 'CUSTOMER', CURRENT_TIMESTAMP)
    `;
    // Inject QA addresses
    await prisma2.$executeRaw`
      INSERT INTO "Address" ("id", "userId", "label", "fullName", "phone", "line1", "city", "state", "pincode", "isDefault", "updatedAt") VALUES
        ('addr-qa-1', 'user-qa-1', 'Home', 'QA User 1', '1234567890', '1 QA St', 'Qa City', 'QA State', '111111', true, CURRENT_TIMESTAMP),
        ('addr-qa-2', 'user-qa-1', 'Office', 'QA User 1', '1234567890', '2 QA St', 'Qa City', 'QA State', '222222', false, CURRENT_TIMESTAMP),
        ('addr-qa-3', 'user-qa-2', 'Home', 'QA User 2', '1234567890', '3 QA St', 'Qa City', 'QA State', '333333', true, CURRENT_TIMESTAMP),
        ('addr-qa-4', 'user-qa-2', 'Office', 'QA User 2', '1234567890', '4 QA St', 'Qa City', 'QA State', '444444', false, CURRENT_TIMESTAMP),
        ('addr-qa-5', 'user-qa-3', 'Home', 'QA User 3', '1234567890', '5 QA St', 'Qa City', 'QA State', '555555', true, CURRENT_TIMESTAMP),
        ('addr-qa-6', 'user-qa-3', 'Office', 'QA User 3', '1234567890', '6 QA St', 'Qa City', 'QA State', '666666', false, CURRENT_TIMESTAMP),
        ('addr-qa-7', 'user-qa-4', 'Home', 'QA User 4', '1234567890', '7 QA St', 'Qa City', 'QA State', '777777', true, CURRENT_TIMESTAMP),
        ('addr-qa-8', 'user-qa-4', 'Office', 'QA User 4', '1234567890', '8 QA St', 'Qa City', 'QA State', '888888', false, CURRENT_TIMESTAMP)
    `;
  } finally {
    await prisma2.$disconnect();
  }

  // 3️⃣  re‑run production seed – must NOT create any new users/orders/addresses/carts/wishlists
  execSync('node --import tsx prisma/seed.ts', {
    cwd: REPO_CWD,
    env: { ...process.env, SEED_MODE: 'production', TEST_DATABASE_URL: DB_URL },
  });

  const result = await withPrisma(async (prisma) => ({
    userCount: await prisma.user.count(),
    orderCount: await prisma.order.count(),
    addressCount: await prisma.address.count(),
    cartCount: await prisma.cart.count(),
    wishlistCount: await prisma.wishlist.count(),
  }));

  assert.equal(result.userCount, 4);
  assert.equal(result.orderCount, 0);
  assert.equal(result.addressCount, 8);
  assert.equal(result.cartCount, 0);
  assert.equal(result.wishlistCount, 0);
});

// ----- Test 5: catalogue preservation after each seed mode -----
test('catalogue (products, categories, coupons, offers) is preserved after each seed mode', async () => {
  const fetchCatalogue = async () => {
    return await withPrisma(async (prisma) => {
      const products = await prisma.product.findMany({
        include: { inventory: true, category: true },
        orderBy: { slug: 'asc' },
      });
      const categories = await prisma.category.findMany({ orderBy: { slug: 'asc' } });
      const coupons = await prisma.coupon.findMany({ orderBy: { code: 'asc' } });
      const offers = await prisma.offer.findMany({
        include: { coupon: true },
        orderBy: { title: 'asc' },
      });

      const productRows = products.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        price: p.price,
        sku: p.inventory ? p.inventory.sku : null,
        categorySlug: p.category ? p.category.slug : null,
      }));
      const categoryRows = categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
      }));
      const couponRows = coupons.map((c) => ({
        id: c.id,
        code: c.code,
        discountType: c.discountType,
        discountValue: c.discountValue,
        minOrder: c.minOrder,
        isActive: c.isActive,
      }));
      const offerRows = offers.map((o) => ({
        id: o.id,
        title: o.title,
        discountType: o.discountType,
        discountValue: o.discountValue,
        minOrder: o.minOrder,
        sortOrder: o.sortOrder,
        couponCode: o.coupon ? o.coupon.code : null,
      }));
      return { products: productRows, categories: categoryRows, coupons: couponRows, offers: offerRows };
    });
  };

  const baseline = await fetchCatalogue();

  /* ---- Production mode ---- */
  execSync('node --import tsx prisma/seed.ts', {
    cwd: REPO_CWD,
    env: { ...process.env, SEED_MODE: 'production', TEST_DATABASE_URL: DB_URL },
  });
  const afterProd = await fetchCatalogue();
  assert.deepEqual(afterProd, baseline);

  /* ---- Development mode ---- */
  execSync('node --import tsx prisma/seed.ts', {
    cwd: REPO_CWD,
    env: { ...process.env, SEED_MODE: 'development', TEST_DATABASE_URL: DB_URL },
  });
  const afterDev = await fetchCatalogue();
  assert.deepEqual(afterDev, baseline);

  /* ---- QA mode ---- */
  execSync('node --import tsx prisma/seed.ts', {
    cwd: REPO_CWD,
    env: { ...process.env, SEED_MODE: 'qa', TEST_DATABASE_URL: DB_URL },
  });
  const afterQa = await fetchCatalogue();
  assert.deepEqual(afterQa, baseline);
});
