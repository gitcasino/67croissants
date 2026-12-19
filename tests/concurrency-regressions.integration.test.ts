import { PrismaClient } from "@prisma/client";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  finalizeOrderPayment,
  createOrderFromCart,
} from "../lib/services/orders";
import {
  addCartItem,
  replaceCart,
  removeCartItem,
  updateCartItem,
} from "../lib/services/cart";
import { createPatchHandler } from "../app/api/addresses/[id]/route";

const DB_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:55432/croissants_test?schema=public";

process.env.NEXT_PUBLIC_APP_URL = "https://test.example.com";

async function cleanDatabase() {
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

async function seedFixtures(db: PrismaClient) {
  await db.category.create({
    data: { id: "cat-test", name: "Category", slug: "cat-test" },
  });
  for (const p of [
    { id: "prod-a", name: "A", slug: "a", price: 100, mrp: 120, stock: 10 },
    { id: "prod-b", name: "B", slug: "b", price: 200, mrp: 240, stock: 10 },
  ]) {
    await db.product.create({
      data: {
        id: p.id,
        name: p.name,
        slug: p.slug,
        brand: "Brand",
        description: "desc",
        categoryId: "cat-test",
        unit: "1 unit",
        price: p.price,
        mrp: p.mrp,
        inventory: { create: { sku: `sku-${p.id}`, stock: p.stock } },
      },
    });
  }
  await db.user.create({
    data: { id: "user-c", name: "C", email: "c@test.local", passwordHash: "x" },
  });
  await db.address.create({
    data: {
      id: "addr-test",
      userId: "user-c",
      label: "Home",
      fullName: "C",
      phone: "9876543210",
      line1: "1 St",
      city: "Pune",
      state: "MH",
      pincode: "411001",
      isDefault: true,
    },
  });
}

async function newDb() {
  return new PrismaClient({ datasources: { db: { url: DB_URL } } });
}

async function createOrder(db: PrismaClient, userId: string, items: {
  id: string;
  productId: string;
  name: string;
  brand: string;
  image: null;
  unit: string;
  price: number;
  quantity: number;
  total: number;
}[]) {
  return db.order.create({
    data: {
      id: "ord-1",
      orderNumber: "ORD-1",
      userId,
      status: "PLACED",
      paymentStatus: "PENDING",
      paymentMethod: "COD",
      addressId: "addr-test",
      subTotal: 0,
      discount: 0,
      deliveryFee: 0,
      tax: 0,
      total: 0,
      items: { create: items.map((i) => ({
        id: i.id,
        productId: i.productId,
        name: i.name,
        brand: i.brand,
        image: null,
        unit: i.unit,
        price: i.price,
        quantity: i.quantity,
        total: i.total,
      })) },
    },
  });
}

function item(id: string, productId: string, quantity: number, price: number) {
  return { id, productId, name: productId, brand: "Brand", image: null as null, unit: "1 unit", price, quantity, total: price * quantity };
}

async function runFinalize(orderId: string, userId: string, db: PrismaClient, status: "PENDING" | "SUCCESS" | "FAILED") {
  await finalizeOrderPayment(orderId, userId, status as never, db);
}

async function cartItemsFor(db: PrismaClient, userId: string) {
  const cart = await db.cart.findUnique({ where: { userId } });
  if (!cart) return [];
  return db.cartItem.findMany({ where: { cartId: cart.id } });
}

test("finalizeOrderPayment preserves a new cart product added after checkout", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    const cart = await db.cart.create({ data: { userId } });
    await db.cartItem.create({
      data: { id: "ci-b", cartId: cart.id, productId: "prod-b", quantity: 1 },
    });
    await createOrder(db, userId, [item("oi-1", "prod-a", 1, 100)]);
    await runFinalize("ord-1", userId, db, "SUCCESS");
    const remaining = await db.cartItem.findMany({ where: { cartId: cart.id } });
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].productId, "prod-b");
  } finally {
    await db.$disconnect();
  }
});

test("finalizeOrderPayment preserves increased quantity during payment", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    const cart = await db.cart.create({ data: { userId } });
    await db.cartItem.create({
      data: { id: "ci-a", cartId: cart.id, productId: "prod-a", quantity: 5 },
    });
    await createOrder(db, userId, [item("oi-1", "prod-a", 2, 100)]);
    await runFinalize("ord-1", userId, db, "SUCCESS");
    const remaining = await db.cartItem.findMany({ where: { cartId: cart.id } });
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].quantity, 5);
  } finally {
    await db.$disconnect();
  }
});

test("finalizeOrderPayment handles reduced quantity during payment by preserving the reduction", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    const cart = await db.cart.create({ data: { userId } });
    await db.cartItem.create({
      data: { id: "ci-a", cartId: cart.id, productId: "prod-a", quantity: 1 },
    });
    await createOrder(db, userId, [item("oi-1", "prod-a", 2, 100)]);
    await runFinalize("ord-1", userId, db, "SUCCESS");
    const remaining = await db.cartItem.findMany({ where: { cartId: cart.id } });
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].quantity, 1);
  } finally {
    await db.$disconnect();
  }
});

test("finalizeOrderPayment does not recreate removed products", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    const cart = await db.cart.create({ data: { userId } });
    await createOrder(db, userId, [item("oi-1", "prod-a", 1, 100)]);
    await runFinalize("ord-1", userId, db, "SUCCESS");
    const remaining = await db.cartItem.findMany({ where: { cartId: cart.id } });
    assert.equal(remaining.length, 0);
  } finally {
    await db.$disconnect();
  }
});

test("repeated finalization does not modify the cart twice", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    const cart = await db.cart.create({ data: { userId } });
    await db.cartItem.create({
      data: { id: "ci-a", cartId: cart.id, productId: "prod-a", quantity: 3 },
    });
    await createOrder(db, userId, [item("oi-1", "prod-a", 1, 100)]);
    await runFinalize("ord-1", userId, db, "SUCCESS");
    await runFinalize("ord-1", userId, db, "SUCCESS");
    const remaining = await db.cartItem.findMany({ where: { cartId: cart.id } });
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].quantity, 3);
  } finally {
    await db.$disconnect();
  }
});

test("concurrent additions to the same product preserve all increments", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    const calls = Array.from({ length: 5 }, () => addCartItem(userId, "prod-a", 1, db));
    await Promise.all(calls);
    const cart = await db.cart.findUnique({ where: { userId } });
    const items = await db.cartItem.findMany({ where: { cartId: cart!.id } });
    assert.equal(items.reduce((s, i) => s + i.quantity, 0), 5);
  } finally {
    await db.$disconnect();
  }
});

test("concurrent additions of different products preserve both", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    await Promise.all([
      addCartItem(userId, "prod-a", 1, db),
      addCartItem(userId, "prod-b", 1, db),
    ]);
    const cart = await db.cart.findUnique({ where: { userId } });
    const items = await db.cartItem.findMany({ where: { cartId: cart!.id } });
    assert.equal(items.length, 2);
    for (const p of ["prod-a", "prod-b"]) {
      assert.ok(items.some((i) => i.productId === p));
    }
  } finally {
    await db.$disconnect();
  }
});

test("concurrent cart mutation and merge do not overwrite one another", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    const cart = await db.cart.create({ data: { userId } });
    await db.cartItem.create({
      data: { id: "ci-a", cartId: cart.id, productId: "prod-a", quantity: 1 },
    });
    await Promise.all([
      updateCartItem(userId, "prod-a", 2, db),
      addCartItem(userId, "prod-b", 1, db),
    ]);
    const items = await db.cartItem.findMany({ where: { cartId: cart.id } });
    const byProduct = new Map(items.map((i) => [i.productId, i.quantity]));
    assert.equal(byProduct.get("prod-a"), 2);
    assert.equal(byProduct.get("prod-b"), 1);
  } finally {
    await db.$disconnect();
  }
});

test("concurrent default-address changes leave at most one default", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    await db.address.create({
      data: {
        id: "addr-2",
        userId: "user-c",
        label: "Work",
        fullName: "C",
        phone: "9876543211",
        line1: "2 St",
        city: "Pune",
        state: "MH",
        pincode: "411002",
      },
    });
    const patchHandler = createPatchHandler({
      requireAuth: async () => ({ id: "user-c" }),
      db,
    });
    const reqA = makeRequest("PATCH", { isDefault: true });
    const reqB = makeRequest("PATCH", { isDefault: true });
    const pA = patchHandler(reqA, makeParams("addr-2"));
    const pB = patchHandler(reqB, makeParams("addr-test"));
    await Promise.all([pA, pB]);
    const addresses = await db.address.findMany({ where: { userId: "user-c" } });
    const defaults = addresses.filter((a) => a.isDefault);
    assert.equal(defaults.length, 1);
  } finally {
    await db.$disconnect();
  }
});

function makeRequest(method: "PATCH", body?: unknown) {
  const headers: Record<string, string> = { origin: "https://test.example.com" };
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request("https://test.example.com/api/addresses/addr-2", {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

const checkoutInput = {
  addressId: "addr-test",
  deliveryOption: "STANDARD",
  paymentMethod: "COD",
} as const;

test("checkout quantity 2, customer reduces to 1, payment succeeds: preserve the customer's new state", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);
    const order = await createOrderFromCart(checkoutInput, userId, "key-reduce-0001", db);
    await updateCartItem(userId, "prod-a", 1, db);
    await runFinalize(order.id, userId, db, "PENDING");
    const remaining = await cartItemsFor(db, userId);
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].quantity, 1);
  } finally {
    await db.$disconnect();
  }
});

test("checkout quantity 2, customer removes the line and re-adds it: preserve the new line", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);
    const order = await createOrderFromCart(checkoutInput, userId, "key-readd-0001", db);
    await removeCartItem(userId, "prod-a", db);
    await addCartItem(userId, "prod-a", 1, db);
    await runFinalize(order.id, userId, db, "PENDING");
    const remaining = await cartItemsFor(db, userId);
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].quantity, 1);
  } finally {
    await db.$disconnect();
  }
});

test("COD finalization succeeds while payment remains PENDING", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);
    const order = await createOrderFromCart(checkoutInput, userId, "key-cod-0001", db);
    await runFinalize(order.id, userId, db, "PENDING");
    const updated = await db.order.findUnique({
      where: { id: order.id },
      include: { items: true },
    });
    assert.equal(updated?.paymentStatus, "PENDING");
    assert.equal(updated?.cartReconciled, true);
    const remaining = await cartItemsFor(db, userId);
    assert.equal(remaining.length, 0);
  } finally {
    await db.$disconnect();
  }
});

test("repeated COD finalization does not reconcile twice", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);
    const order = await createOrderFromCart(checkoutInput, userId, "key-codrep-0001", db);
    await updateCartItem(userId, "prod-a", 5, db);
    await runFinalize(order.id, userId, db, "PENDING");
    await runFinalize(order.id, userId, db, "PENDING");
    const remaining = await cartItemsFor(db, userId);
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].quantity, 3);
  } finally {
    await db.$disconnect();
  }
});

test("concurrent COD finalization calls do not reconcile twice", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);
    const order = await createOrderFromCart(checkoutInput, userId, "key-conc-0001", db);
    await updateCartItem(userId, "prod-a", 5, db);
    await Promise.all([
      finalizeOrderPayment(order.id, userId, "PENDING" as never, db),
      finalizeOrderPayment(order.id, userId, "PENDING" as never, db),
    ]);
    const remaining = await cartItemsFor(db, userId);
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].quantity, 3);
  } finally {
    await db.$disconnect();
  }
});

test("legacy order with null cartItemId and an existing same-product cart line: preserve the cart line unchanged", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    const cart = await db.cart.create({ data: { userId } });
    await db.cartItem.create({
      data: { id: "ci-a", cartId: cart.id, productId: "prod-a", quantity: 5 },
    });
    await createOrder(db, userId, [item("oi-1", "prod-a", 2, 100)]);
    await runFinalize("ord-1", userId, db, "SUCCESS");
    const remaining = await db.cartItem.findMany({ where: { cartId: cart.id } });
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].quantity, 5);
  } finally {
    await db.$disconnect();
  }
});

test("legacy order with null cartItemId and a removed/re-added product: preserve the new cart line unchanged", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    const cart = await db.cart.create({ data: { userId } });
    await db.cartItem.create({
      data: { id: "ci-a", cartId: cart.id, productId: "prod-a", quantity: 7 },
    });
    await createOrder(db, userId, [item("oi-1", "prod-a", 2, 100)]);
    await runFinalize("ord-1", userId, db, "SUCCESS");
    const remaining = await db.cartItem.findMany({ where: { cartId: cart.id } });
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].quantity, 7);
  } finally {
    await db.$disconnect();
  }
});

test("new snapshot-linked orders continue reconciling correctly", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);
    const order = await createOrderFromCart(checkoutInput, userId, "key-snap-0001", db);
    await updateCartItem(userId, "prod-a", 5, db);
    await runFinalize(order.id, userId, db, "SUCCESS");
    const remaining = await cartItemsFor(db, userId);
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].quantity, 3);
  } finally {
    await db.$disconnect();
  }
});

test("a subsequent legitimate SUCCESS update changes paymentStatus without reconciling the cart again", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);
    const order = await createOrderFromCart(checkoutInput, userId, "key-pend-0001", db);
    await runFinalize(order.id, userId, db, "PENDING");
    await runFinalize(order.id, userId, db, "SUCCESS");
    const updated = await db.order.findUnique({
      where: { id: order.id },
      include: { items: true },
    });
    assert.equal(updated?.paymentStatus, "SUCCESS");
    assert.equal(updated?.cartReconciled, true);
    const remaining = await cartItemsFor(db, userId);
    assert.equal(remaining.length, 0);
  } finally {
    await db.$disconnect();
  }
});

test("repeated SUCCESS finalization does not reconcile twice", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);
    const order = await createOrderFromCart(checkoutInput, userId, "key-succrep-0001", db);
    await updateCartItem(userId, "prod-a", 5, db);
    await runFinalize(order.id, userId, db, "SUCCESS");
    await runFinalize(order.id, userId, db, "SUCCESS");
    const remaining = await cartItemsFor(db, userId);
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].quantity, 3);
  } finally {
    await db.$disconnect();
  }
});

test("concurrent finalization calls preserve the correct payment status and reconcile exactly once", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);
    const order = await createOrderFromCart(checkoutInput, userId, "key-concsucc-0001", db);
    await updateCartItem(userId, "prod-a", 5, db);
    await Promise.all([
      finalizeOrderPayment(order.id, userId, "SUCCESS" as never, db),
      finalizeOrderPayment(order.id, userId, "SUCCESS" as never, db),
    ]);
    const remaining = await cartItemsFor(db, userId);
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].quantity, 3);
    const updated = await db.order.findUnique({ where: { id: order.id } });
    assert.equal(updated?.paymentStatus, "SUCCESS");
    assert.equal(updated?.cartReconciled, true);
  } finally {
    await db.$disconnect();
  }
});

test("SUCCESS to PENDING transition is rejected", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    const cart = await db.cart.create({ data: { userId } });
    await db.cartItem.create({
      data: { id: "ci-a", cartId: cart.id, productId: "prod-a", quantity: 2 },
    });
    await createOrder(db, userId, [item("oi-1", "prod-a", 2, 100)]);
    await runFinalize("ord-1", userId, db, "SUCCESS");
    await assert.rejects(() => runFinalize("ord-1", userId, db, "PENDING"));
  } finally {
    await db.$disconnect();
  }
});

test("FAILED to SUCCESS transition is rejected", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    await createOrder(db, userId, [item("oi-1", "prod-a", 2, 100)]);
    await db.order.update({
      where: { id: "ord-1" },
      data: { paymentStatus: "FAILED" },
    });
    await assert.rejects(() => runFinalize("ord-1", userId, db, "SUCCESS"));
  } finally {
    await db.$disconnect();
  }
});

test("finalizeOrderPayment returns the final committed order state", async () => {
  await cleanDatabase();
  const db = await newDb();
  try {
    await seedFixtures(db);
    const userId = "user-c";
    await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);
    const order = await createOrderFromCart(checkoutInput, userId, "key-retstate-0001", db);
    await updateCartItem(userId, "prod-a", 5, db);
    const result = await finalizeOrderPayment(order.id, userId, "SUCCESS" as never, db);
    assert.equal(result.paymentStatus, "SUCCESS");
    assert.equal(result.cartReconciled, true);
    assert.equal(result.status, "PLACED");
    assert.ok(Array.isArray(result.items));
    const remaining = await cartItemsFor(db, userId);
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].quantity, 3);
  } finally {
    await db.$disconnect();
  }
});
