import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { replaceCart, getCart } from "../lib/services/cart";
import {
  CheckoutError,
  placeOrder,
  type CheckoutPaymentDetails,
} from "../lib/services/checkout";
import { failOrderAndRelease } from "../lib/services/orders";
import type { CheckoutInput } from "../lib/validation";

process.env.PAYMENT_SIMULATION_DELAY_MS = "0";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

const products = [
  {
    id: "prod-a",
    name: "Checkout Apples",
    slug: "checkout-apples",
    price: 100,
    mrp: 120,
    stock: 10,
  },
  {
    id: "prod-b",
    name: "Checkout Bread",
    slug: "checkout-bread",
    price: 250,
    mrp: 300,
    stock: 5,
  },
];

let db: PrismaClient;
let userId: string;

const baseCheckout: CheckoutInput = {
  addressId: "addr-test",
  deliveryOption: "STANDARD",
  paymentMethod: "COD",
};

async function cleanDatabase() {
  await db.$executeRawUnsafe(`
    TRUNCATE TABLE
      "OrderItem", "Order", "Payment", "CouponUsage", "Coupon",
      "CartItem", "Cart", "WishlistItem", "Wishlist",
      "Address", "OfferUsage", "ProductOffer", "CategoryOnOffer",
      "Offer", "Inventory", "Product", "Category", "User"
    RESTART IDENTITY CASCADE
  `);
}

async function seedFixtures() {
  await db.category.create({
    data: { id: "cat-test", name: "Checkout Category", slug: "checkout-category" },
  });

  for (const product of products) {
    await db.product.create({
      data: {
        id: product.id,
        name: product.name,
        slug: product.slug,
        brand: "Checkout Brand",
        description: "Checkout test product",
        categoryId: "cat-test",
        unit: "1 unit",
        price: product.price,
        mrp: product.mrp,
        inventory: { create: { sku: `sku-${product.id}`, stock: product.stock } },
      },
    });
  }

  await db.user.create({
    data: {
      id: "user-test",
      name: "Checkout User",
      email: "checkout-test@example.com",
      passwordHash: "not-a-real-hash",
    },
  });
  userId = "user-test";

  await db.address.create({
    data: {
      id: "addr-test",
      userId,
      label: "Home",
      fullName: "Checkout User",
      phone: "9876543210",
      line1: "1 Checkout Street",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411001",
      isDefault: true,
    },
  });

  await db.coupon.create({
    data: {
      id: "coupon-fresh",
      code: "FRESH10",
      description: "Ten percent off",
      discountType: "PERCENT",
      discountValue: 10,
      maxDiscount: 50,
      maxUsage: 10,
    },
  });
  await db.coupon.create({
    data: {
      id: "coupon-expired",
      code: "EXPIRED",
      discountType: "PERCENT",
      discountValue: 10,
      expiresAt: new Date(Date.now() - 60_000),
    },
  });
  await db.coupon.create({
    data: {
      id: "coupon-once",
      code: "ONCE",
      discountType: "FIXED",
      discountValue: 10,
      maxUsage: 1,
    },
  });
}

async function place(
  input: Partial<CheckoutInput>,
  key: string,
  paymentDetails: CheckoutPaymentDetails = {}
) {
  return placeOrder(
    { ...baseCheckout, ...input },
    userId,
    key,
    paymentDetails,
    db
  );
}

async function orderWithRelations(orderId: string) {
  return db.order.findUnique({
    where: { id: orderId },
    include: { items: true, payments: true, couponUse: true },
  });
}

async function stockOf(productId: string) {
  const inventory = await db.inventory.findUnique({ where: { productId } });
  return inventory?.stock ?? 0;
}

describe(
  "checkout and payment service",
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

    test("COD checkout reserves stock, consumes coupon, clears cart, and leaves payment pending", async () => {
      await replaceCart(
        userId,
        [
          { productId: "prod-a", quantity: 2 },
          { productId: "prod-b", quantity: 1 },
        ],
        db
      );

      const result = await place(
        { couponCode: "fresh10" },
        "checkout-cod-success-0001"
      );

      assert.equal(result.success, true);
      assert.equal(result.paymentStatus, "PENDING");
      assert.equal(result.duplicate, undefined);

      const order = await orderWithRelations(result.orderId);
      assert.ok(order);
      assert.equal(order.status, "PLACED");
      assert.equal(order.paymentStatus, "PENDING");
      assert.equal(order.paymentMethod, "COD");
      assert.equal(order.subTotal, 450);
      assert.equal(order.discount, 45);
      assert.equal(order.deliveryFee, 39);
      assert.equal(order.tax, 20.25);
      assert.equal(order.total, 464.25);
      assert.equal(order.items.length, 2);
      assert.equal(order.payments.length, 1);
      assert.equal(order.payments[0].status, "PENDING");
      assert.equal(order.payments[0].transactionId, null);
      assert.equal(order.payments[0].amount, 464.25);

      assert.equal(await stockOf("prod-a"), 8);
      assert.equal(await stockOf("prod-b"), 4);
      assert.equal(await db.cartItem.count({ where: { cart: { userId } } }), 0);
      assert.equal(await db.couponUsage.count(), 1);
      const coupon = await db.coupon.findUnique({ where: { code: "FRESH10" } });
      assert.equal(coupon?.usedCount, 1);
    });

    test("duplicate COD submission returns the original order exactly once", async () => {
      await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);

      const first = await place({}, "checkout-cod-duplicate-0001");
      const second = await place({}, "checkout-cod-duplicate-0001");

      assert.equal(second.duplicate, true);
      assert.equal(second.orderId, first.orderId);
      assert.equal(await db.order.count(), 1);
      assert.equal(await db.payment.count(), 1);
      assert.equal(await stockOf("prod-a"), 8);
      assert.equal(await db.cartItem.count({ where: { cart: { userId } } }), 0);
    });

    test("successful simulated CARD checkout captures a single successful payment", async () => {
      await replaceCart(userId, [{ productId: "prod-a", quantity: 1 }], db);

      const result = await place(
        { paymentMethod: "CARD" },
        "checkout-card-success-0001",
        { cardNumber: "4111111111111111" }
      );

      assert.equal(result.paymentStatus, "SUCCESS");
      assert.ok(result.transactionId);

      const order = await orderWithRelations(result.orderId);
      assert.ok(order);
      assert.equal(order.paymentStatus, "SUCCESS");
      assert.equal(order.payments.length, 1);
      assert.equal(order.payments[0].status, "SUCCESS");
      assert.equal(order.payments[0].amount, 144);
      assert.equal(await stockOf("prod-a"), 9);
      assert.equal(await db.cartItem.count({ where: { cart: { userId } } }), 0);
    });

    test("duplicate successful CARD submission does not create a second payment", async () => {
      await replaceCart(userId, [{ productId: "prod-a", quantity: 1 }], db);

      const first = await place(
        { paymentMethod: "CARD" },
        "checkout-card-duplicate-0001",
        { cardNumber: "4111111111111111" }
      );
      const second = await place(
        { paymentMethod: "CARD" },
        "checkout-card-duplicate-0001",
        { cardNumber: "4111111111111111" }
      );

      assert.equal(second.duplicate, true);
      assert.equal(second.orderId, first.orderId);
      assert.equal(await db.order.count(), 1);
      assert.equal(await db.payment.count(), 1);
      assert.equal(await stockOf("prod-a"), 9);
      assert.equal(await db.cartItem.count({ where: { cart: { userId } } }), 0);
    });

    test("failed CARD payment cancels the order, restores stock and coupon, and keeps the cart", async () => {
      await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);

      let failure: CheckoutError | null = null;
      try {
        await place(
          { paymentMethod: "CARD", couponCode: "FRESH10" },
          "checkout-card-failure-0001",
          { cardNumber: "4111111111114242" }
        );
      } catch (error) {
        failure = error as CheckoutError;
      }

      assert.ok(failure);
      assert.equal(failure.code, "PAYMENT_FAILED");
      assert.equal(failure.status, 402);
      assert.ok(failure.orderId);

      const order = await orderWithRelations(failure.orderId);
      assert.ok(order);
      assert.equal(order.status, "CANCELLED");
      assert.equal(order.paymentStatus, "FAILED");
      assert.equal(order.payments.length, 1);
      assert.equal(order.payments[0].status, "FAILED");
      assert.equal(await stockOf("prod-a"), 10);
      assert.equal(await db.couponUsage.count(), 0);
      const coupon = await db.coupon.findUnique({ where: { code: "FRESH10" } });
      assert.equal(coupon?.usedCount, 0);
      assert.deepEqual(await getCart(userId, db), [
        {
          quantity: 2,
          product: {
            id: "prod-a",
            name: "Checkout Apples",
            brand: "Checkout Brand",
            image: null,
            unit: "1 unit",
            price: 100,
            mrp: 120,
            slug: "checkout-apples",
            stock: 10,
          },
        },
      ]);

      assert.equal(await failOrderAndRelease(failure.orderId, db), false);
      assert.equal(await stockOf("prod-a"), 10);
      assert.equal(coupon?.usedCount, 0);

      await assert.rejects(
        () =>
          place(
            { paymentMethod: "CARD", couponCode: "FRESH10" },
            "checkout-card-failure-0001",
            { cardNumber: "4111111111114242" }
          ),
        (error: unknown) =>
          error instanceof CheckoutError &&
          error.code === "CHECKOUT_FAILED" &&
          error.status === 409
      );
      assert.equal(await db.order.count(), 1);
      assert.equal(await db.payment.count(), 1);
      assert.equal(await stockOf("prod-a"), 10);
    });

    test("insufficient stock creates no order, payment, or inventory change", async () => {
      await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);
      await db.inventory.update({
        where: { productId: "prod-a" },
        data: { stock: 1 },
      });

      await assert.rejects(
        () => place({}, "checkout-insufficient-stock-0001"),
        /Insufficient stock/
      );

      assert.equal(await db.order.count(), 0);
      assert.equal(await db.payment.count(), 0);
      assert.equal(await stockOf("prod-a"), 1);
      assert.deepEqual(await getCart(userId, db), [
        {
          quantity: 2,
          product: {
            id: "prod-a",
            name: "Checkout Apples",
            brand: "Checkout Brand",
            image: null,
            unit: "1 unit",
            price: 100,
            mrp: 120,
            slug: "checkout-apples",
            stock: 1,
          },
        },
      ]);
    });

    test("invalid coupon creates no order and leaves stock and usage untouched", async () => {
      await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);

      await assert.rejects(
        () => place({ couponCode: "EXPIRED" }, "checkout-invalid-coupon-0001"),
        /expired/
      );

      assert.equal(await db.order.count(), 0);
      assert.equal(await db.payment.count(), 0);
      assert.equal(await stockOf("prod-a"), 10);
      assert.equal(await db.couponUsage.count(), 0);
    });

    test("a successful payment cannot be rolled back or have stock restored", async () => {
      await replaceCart(
        userId,
        [
          { productId: "prod-a", quantity: 1 },
          { productId: "prod-b", quantity: 1 },
        ],
        db
      );

      const result = await place(
        { paymentMethod: "CARD", couponCode: "FRESH10" },
        "checkout-card-no-rollback-0001",
        { cardNumber: "4111111111111111" }
      );

      assert.equal(await failOrderAndRelease(result.orderId, db), false);
      assert.equal(await failOrderAndRelease(result.orderId, db), false);

      const order = await orderWithRelations(result.orderId);
      assert.ok(order);
      assert.equal(order.status, "PLACED");
      assert.equal(order.paymentStatus, "SUCCESS");
      assert.equal(await stockOf("prod-a"), 9);
      assert.equal(await stockOf("prod-b"), 4);
      assert.equal(await db.couponUsage.count(), 1);
      const coupon = await db.coupon.findUnique({ where: { code: "FRESH10" } });
      assert.equal(coupon?.usedCount, 1);
    });

    test("a coupon can only be used once per customer", async () => {
      await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);
      await place({ couponCode: "FRESH10" }, "checkout-coupon-first-0001");

      await replaceCart(userId, [{ productId: "prod-b", quantity: 1 }], db);
      await assert.rejects(
        () => place({ couponCode: "FRESH10" }, "checkout-coupon-second-0001"),
        /already used/
      );

      assert.equal(await db.order.count(), 1);
      assert.equal(await db.couponUsage.count(), 1);
      const coupon = await db.coupon.findUnique({ where: { code: "FRESH10" } });
      assert.equal(coupon?.usedCount, 1);
      assert.equal(await stockOf("prod-b"), 5);
      assert.deepEqual(await getCart(userId, db), [
        {
          quantity: 1,
          product: {
            id: "prod-b",
            name: "Checkout Bread",
            brand: "Checkout Brand",
            image: null,
            unit: "1 unit",
            price: 250,
            mrp: 300,
            slug: "checkout-bread",
            stock: 5,
          },
        },
      ]);
    });

    test("coupon maximum usage is enforced across customers", async () => {
      await db.user.create({
        data: {
          id: "user-other",
          name: "Other Checkout User",
          email: "checkout-other@example.com",
          passwordHash: "not-a-real-hash",
        },
      });
      await db.address.create({
        data: {
          id: "addr-other",
          userId: "user-other",
          label: "Home",
          fullName: "Other User",
          phone: "9876543210",
          line1: "2 Checkout Street",
          city: "Pune",
          state: "Maharashtra",
          pincode: "411001",
        },
      });

      await replaceCart(userId, [{ productId: "prod-a", quantity: 1 }], db);
      await place({ couponCode: "ONCE" }, "checkout-once-first-0001");

      await replaceCart(
        "user-other",
        [{ productId: "prod-a", quantity: 1 }],
        db
      );
      await assert.rejects(
        () =>
          placeOrder(
            {
              ...baseCheckout,
              addressId: "addr-other",
              couponCode: "ONCE",
            },
            "user-other",
            "checkout-once-second-0001",
            {},
            db
          ),
        /usage limit/
      );

      assert.equal(await db.order.count(), 1);
      assert.equal(await db.couponUsage.count(), 1);
      const coupon = await db.coupon.findUnique({ where: { code: "ONCE" } });
      assert.equal(coupon?.usedCount, 1);
      assert.equal(await stockOf("prod-a"), 9);
    });

    test("cancelling a pending COD order restores stock and coupon exactly once", async () => {
      await replaceCart(userId, [{ productId: "prod-a", quantity: 2 }], db);
      const result = await place(
        { couponCode: "FRESH10" },
        "checkout-cancel-cod-0001"
      );

      assert.equal(await failOrderAndRelease(result.orderId, db), true);
      const order = await orderWithRelations(result.orderId);
      assert.ok(order);
      assert.equal(order.status, "CANCELLED");
      assert.equal(order.paymentStatus, "FAILED");
      assert.equal(order.payments[0].status, "FAILED");
      assert.equal(await stockOf("prod-a"), 10);
      assert.equal(await db.couponUsage.count(), 0);
      const coupon = await db.coupon.findUnique({ where: { code: "FRESH10" } });
      assert.equal(coupon?.usedCount, 0);

      assert.equal(await failOrderAndRelease(result.orderId, db), false);
      assert.equal(await stockOf("prod-a"), 10);
      const unchanged = await db.coupon.findUnique({ where: { code: "FRESH10" } });
      assert.equal(unchanged?.usedCount, 0);
    });

    test("delivered orders are not cancelled or restocked", async () => {
      await replaceCart(userId, [{ productId: "prod-a", quantity: 1 }], db);
      const result = await place({}, "checkout-delivered-0001");
      await db.order.update({
        where: { id: result.orderId },
        data: { status: "DELIVERED" },
      });

      assert.equal(await failOrderAndRelease(result.orderId, db), false);

      const order = await orderWithRelations(result.orderId);
      assert.ok(order);
      assert.equal(order.status, "DELIVERED");
      assert.equal(order.paymentStatus, "PENDING");
      assert.equal(order.payments[0].status, "PENDING");
      assert.equal(await stockOf("prod-a"), 9);
    });

    test("an in-progress duplicate returns 409 without creating another order or payment", async () => {
      await db.order.create({
        data: {
          id: "order-in-progress",
          orderNumber: "INPROGRESS-1",
          idempotencyKey: "checkout-in-progress-0001",
          userId,
          addressId: "addr-test",
          status: "PLACED",
          paymentStatus: "PENDING",
          paymentMethod: "CARD",
          deliveryOption: "STANDARD",
          subTotal: 100,
          deliveryFee: 39,
          tax: 5,
          total: 144,
        },
      });

      await assert.rejects(
        () =>
          place(
            { paymentMethod: "CARD" },
            "checkout-in-progress-0001",
            { cardNumber: "4111111111111111" }
          ),
        (error: unknown) =>
          error instanceof CheckoutError &&
          error.code === "CHECKOUT_IN_PROGRESS" &&
          error.status === 409
      );

      assert.equal(await db.order.count(), 1);
      assert.equal(await db.payment.count(), 0);
    });
  }
);
