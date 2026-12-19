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

const DB_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:55432/croissants_test?schema=public";
assertIsolatedDbUrl(DB_URL);
process.env.DATABASE_URL = DB_URL;

async function cleanDatabase(): Promise<void> {
  const prisma = new PrismaClient({ datasources: { db: { url: DB_URL } } });
  try {
    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE
        "OrderItem", "Order", "Payment", "CouponUsage", "Coupon",
        "CartItem", "Cart", "WishlistItem", "Wishlist",
        "Address", "OfferUsage", "ProductOffer", "CategoryOnOffer",
        "Offer", "Inventory", "Product", "Category", "User"
      RESTART IDENTITY CASCADE
    `);
  } finally {
    await prisma.$disconnect();
  }
}

async function runSeedProduction(): Promise<void> {
  execSync('node --import tsx prisma/seed.ts', {
    cwd: REPO_CWD,
    env: { ...process.env, SEED_MODE: 'production', TEST_DATABASE_URL: DB_URL },
  });
}

test('seed repairs stale product categoryId in a partially seeded database', async () => {
  await cleanDatabase();
  await runSeedProduction();

  const prisma = new PrismaClient({ datasources: { db: { url: DB_URL } } });
  try {
    // Baseline: all products with their canonical categoryIds.
    const baseline = await prisma.product.findMany({
      select: { id: true, categoryId: true },
      orderBy: { id: 'asc' },
    });
    assert.ok(baseline.length > 0, 'expected seeded products');

    // Corrupt the first product's categoryId to a different existing category.
    const first = baseline[0];
    const otherCategory = await prisma.category.findMany({
      select: { id: true },
      orderBy: { id: 'asc' },
    });
    assert.ok(otherCategory.length >= 2, 'expected at least two categories');
    const wrongCategoryId = otherCategory.find((c) => c.id !== first.categoryId)!.id;
    await prisma.product.update({
      where: { id: first.id },
      data: { categoryId: wrongCategoryId },
    });

    // Re-run the seed; it must reconcile the stale categoryId.
    await runSeedProduction();

    // Verify: product count unchanged, and every product's categoryId matches baseline.
    const after = await prisma.product.findMany({
      select: { id: true, categoryId: true },
      orderBy: { id: 'asc' },
    });
    assert.equal(after.length, baseline.length, 'product count must not change');
    assert.deepEqual(
      after.map((p) => [p.id, p.categoryId]),
      baseline.map((p) => [p.id, p.categoryId]),
      'every product must have its canonical categoryId restored'
    );

    // Foreign-key integrity: every product.categoryId must reference an existing category.
    const categoryIds = new Set((await prisma.category.findMany({ select: { id: true } })).map((c) => c.id));
    for (const p of after) {
      assert.ok(categoryIds.has(p.categoryId), `product ${p.id} references missing category ${p.categoryId}`);
    }
  } finally {
    await prisma.$disconnect();
  }
});
