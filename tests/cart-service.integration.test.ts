import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import {
  CartError,
  addCartItem,
  clearCart,
  getCart,
  mergeCart,
  removeCartItem,
  replaceCart,
  updateCartItem,
} from "../lib/services/cart";
import { createOrderFromCart } from "../lib/services/orders";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

const products = [
  {
    id: "prod-a",
    name: "Test Apples",
    slug: "test-apples",
    price: 100,
    mrp: 120,
    stock: 5,
    isActive: true,
  },
  {
    id: "prod-b",
    name: "Test Bread",
    slug: "test-bread",
    price: 250,
    mrp: 300,
    stock: 2,
    isActive: true,
  },
  {
    id: "prod-c",
    name: "Inactive Item",
    slug: "inactive-item",
    price: 50,
    mrp: 60,
    stock: 10,
    isActive: false,
  },
  {
    id: "prod-d",
    name: "Out of Stock Item",
    slug: "out-of-stock-item",
    price: 75,
    mrp: 90,
    stock: 0,
    isActive: true,
  },
  {
    id: "prod-e",
    name: "Bulk Item",
    slug: "bulk-item",
    price: 10,
    mrp: 12,
    stock: 200,
    isActive: true,
  },
];

let db: PrismaClient;
let userId: string;

async function cleanDatabase() {
  await db.$executeRawUnsafe(`
    TRUNCATE TABLE
      "OrderItem", "Order", "Payment", "CouponUsage",
      "CartItem", "Cart", "WishlistItem", "Wishlist",
      "Address", "OfferUsage", "ProductOffer", "CategoryOnOffer",
      "Offer", "Inventory", "Product", "Category", "User"
    RESTART IDENTITY CASCADE
  `);
}

async function seedFixtures() {
  await db.category.create({
    data: {
      id: "cat-test",
      name: "Test Category",
      slug: "test-category",
    },
  });

  for (const product of products) {
    await db.product.create({
      data: {
        id: product.id,
        name: product.name,
        slug: product.slug,
        brand: "Test Brand",
        description: "Test product",
        categoryId: "cat-test",
        unit: "1 unit",
        price: product.price,
        mrp: product.mrp,
        isActive: product.isActive,
        inventory: {
          create: {
            sku: `sku-${product.id}`,
            stock: product.stock,
          },
        },
      },
    });
  }

  const user = await db.user.create({
    data: {
      id: "user-test",
      name: "Test User",
      email: "cart-test@example.com",
      passwordHash: "not-a-real-hash",
    },
  });
  userId = user.id;

  await db.address.create({
    data: {
      id: "addr-test",
      userId,
      label: "Home",
      fullName: "Test User",
      phone: "9876543210",
      line1: "1 Test Street",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411001",
      isDefault: true,
    },
  });
}

function quantities(items: Awaited<ReturnType<typeof getCart>>) {
  return Object.fromEntries(
    items.map((item) => [item.product.id, item.quantity])
  );
}

describe(
  "server-authoritative cart service",
  { skip: !testDatabaseUrl },
  () => {
    before(async () => {
      db = new PrismaClient({
        datasources: { db: { url: testDatabaseUrl } },
      });
      await cleanDatabase();
    });

    beforeEach(async () => {
      await cleanDatabase();
      await seedFixtures();
    });

    after(async () => {
      await db.$disconnect();
    });

    test("replaceCart deduplicates, clamps to stock, and ignores unavailable products", async () => {
      const items = await replaceCart(
        userId,
        [
          { productId: "prod-a", quantity: 2 },
          { productId: "prod-a", quantity: 9 },
          { productId: "prod-b", quantity: 99 },
          { productId: "prod-c", quantity: 1 },
          { productId: "prod-d", quantity: 1 },
        ],
        db
      );

      assert.deepEqual(quantities(items), { "prod-a": 5, "prod-b": 2 });
      assert.equal(items[0].product.price, 100);
      assert.equal(items[0].product.stock, 5);
      assert.equal(items[1].product.price, 250);
      assert.equal(items[1].product.stock, 2);

      const stored = await db.cartItem.findMany({
        where: { cart: { userId } },
        orderBy: { productId: "asc" },
      });
      assert.deepEqual(
        stored.map((item) => [item.productId, item.quantity]),
        [
          ["prod-a", 5],
          ["prod-b", 2],
        ]
      );
    });

    test("replaceCart caps quantities at the maximum", async () => {
      const items = await replaceCart(
        userId,
        [{ productId: "prod-e", quantity: 500 }],
        db
      );
      assert.equal(items[0].quantity, 99);
    });

    test("addCartItem accumulates and clamps to available stock", async () => {
      await addCartItem(userId, "prod-a", 3, db);
      const items = await addCartItem(userId, "prod-a", 99, db);
      assert.equal(items[0].quantity, 5);

      await assert.rejects(
        () => addCartItem(userId, "prod-c", 1, db),
        (error: unknown) =>
          error instanceof CartError && error.code === "PRODUCT_UNAVAILABLE"
      );
      await assert.rejects(
        () => addCartItem(userId, "prod-d", 1, db),
        (error: unknown) =>
          error instanceof CartError && error.code === "INSUFFICIENT_STOCK"
      );
    });

    test("updateCartItem sets, clamps, creates, and removes lines", async () => {
      await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);

      let items = await updateCartItem(userId, "prod-a", 4, db);
      assert.equal(items[0].quantity, 4);

      items = await updateCartItem(userId, "prod-a", 99, db);
      assert.equal(items[0].quantity, 5);

      items = await updateCartItem(userId, "prod-b", 1, db);
      assert.deepEqual(quantities(items), { "prod-a": 5, "prod-b": 1 });

      items = await updateCartItem(userId, "prod-a", 0, db);
      assert.deepEqual(quantities(items), { "prod-b": 1 });
    });

    test("removeCartItem and clearCart only affect the requested lines", async () => {
      await replaceCart(
        userId,
        [
          { productId: "prod-a", quantity: 1 },
          { productId: "prod-b", quantity: 1 },
        ],
        db
      );

      let items = await removeCartItem(userId, "prod-a", db);
      assert.deepEqual(quantities(items), { "prod-b": 1 });

      items = await clearCart(userId, db);
      assert.deepEqual(items, []);
      assert.equal(await db.cartItem.count({ where: { cart: { userId } } }), 0);
    });

    test("mergeCart combines guest and server carts without duplicates", async () => {
      await addCartItem(userId, "prod-a", 4, db);

      const items = await mergeCart(
        userId,
        [
          { productId: "prod-a", quantity: 4 },
          { productId: "prod-b", quantity: 5 },
          { productId: "prod-c", quantity: 1 },
        ],
        db
      );

      assert.deepEqual(quantities(items), { "prod-a": 5, "prod-b": 2 });
      assert.equal(
        await db.cartItem.count({ where: { cart: { userId } } }),
        2
      );

      const again = await mergeCart(
        userId,
        [
          { productId: "prod-a", quantity: 1 },
          { productId: "prod-b", quantity: 1 },
        ],
        db
      );
      assert.deepEqual(quantities(again), { "prod-a": 5, "prod-b": 2 });
    });

    test("cart data is scoped to the authenticated user", async () => {
      const other = await db.user.create({
        data: {
          id: "user-other",
          name: "Other User",
          email: "other@example.com",
          passwordHash: "not-a-real-hash",
        },
      });

      await addCartItem(userId, "prod-a", 2, db);
      const otherItems = await addCartItem(other.id, "prod-b", 1, db);

      assert.deepEqual(quantities(otherItems), { "prod-b": 1 });
      assert.deepEqual(quantities(await getCart(userId, db)), {
        "prod-a": 2,
      });
    });

    test("checkout uses current database prices instead of cart-client data", async () => {
      await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);
      await db.product.update({
        where: { id: "prod-a" },
        data: { price: 175, mrp: 200 },
      });

      const order = await createOrderFromCart(
        {
          addressId: "addr-test",
          deliveryOption: "STANDARD",
          paymentMethod: "COD",
        },
        userId,
        "cart-checkout-price-test",
        db
      );

      assert.equal(order.items[0].price, 175);
      assert.equal(order.items[0].total, 350);
      assert.equal(order.subTotal, 350);
    });

    test("checkout rolls back when stock changed after the cart was saved", async () => {
      await replaceCart(userId, [{ productId: "prod-a", quantity: 5 }], db);
      await db.inventory.update({
        where: { productId: "prod-a" },
        data: { stock: 2 },
      });

      await assert.rejects(
        () =>
          createOrderFromCart(
            {
              addressId: "addr-test",
              deliveryOption: "STANDARD",
              paymentMethod: "COD",
            },
            userId,
            "cart-checkout-stock-test",
            db
          ),
        /Insufficient stock/
      );

      const inventory = await db.inventory.findUnique({
        where: { productId: "prod-a" },
      });
      assert.equal(inventory?.stock, 2);
      assert.equal(await db.order.count(), 0);
    });
  }
);
