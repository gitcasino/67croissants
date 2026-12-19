import test from "node:test";
import assert from "node:assert/strict";
import {
  cardSchema,
  cartLineInputSchema,
  cartReplaceSchema,
  cartUpdateSchema,
  checkoutSchema,
} from "../lib/validation";
import { calculateCouponDiscount } from "../lib/services/orders";

const validCheckout = {
  addressId: "addr_1",
  deliveryOption: "STANDARD",
  paymentMethod: "COD",
};

test("checkoutSchema accepts a valid COD checkout", () => {
  assert.equal(checkoutSchema.safeParse(validCheckout).success, true);
});

test("checkoutSchema accepts a valid idempotency key", () => {
  const result = checkoutSchema.safeParse({
    ...validCheckout,
    idempotencyKey: "4f9c2c3e-7c6f-4f6e-9f3a-2b1d8e7a6c5b",
  });
  assert.equal(result.success, true);
});

test("checkoutSchema rejects too-short idempotency keys", () => {
  const result = checkoutSchema.safeParse({
    ...validCheckout,
    idempotencyKey: "short",
  });
  assert.equal(result.success, false);
});

test("checkoutSchema rejects unknown payment methods", () => {
  const result = checkoutSchema.safeParse({
    ...validCheckout,
    paymentMethod: "BANK_TRANSFER",
  });
  assert.equal(result.success, false);
});

test("cardSchema accepts the fields the checkout UI collects", () => {
  const result = cardSchema.safeParse({
    name: "Priya Sharma",
    number: "4111111111111111",
    expiry: "12/30",
    cvv: "123",
  });
  assert.equal(result.success, true);
});

test("cardSchema rejects missing expiry and CVV", () => {
  const result = cardSchema.safeParse({
    name: "Priya Sharma",
    number: "4111111111111111",
  });
  assert.equal(result.success, false);
});

test("cart schemas accept valid line and replacement payloads", () => {
  assert.equal(
    cartLineInputSchema.safeParse({ productId: "p1", quantity: "2" }).success,
    true
  );
  assert.equal(
    cartReplaceSchema.safeParse({
      items: [{ productId: "p1", quantity: 2 }],
    }).success,
    true
  );
});

test("cart schemas reject malformed quantities and empty product ids", () => {
  assert.equal(
    cartLineInputSchema.safeParse({ productId: "p1", quantity: 0 }).success,
    false
  );
  assert.equal(
    cartLineInputSchema.safeParse({ productId: " ", quantity: 1 }).success,
    false
  );
  assert.equal(
    cartUpdateSchema.safeParse({ productId: "p1", quantity: 0 }).success,
    true
  );
  assert.equal(
    cartUpdateSchema.safeParse({ productId: "p1", quantity: -1 }).success,
    false
  );
});

test("calculateCouponDiscount applies percentage, caps, and never exceeds subtotal", () => {
  assert.equal(
    calculateCouponDiscount(
      { discountType: "PERCENT", discountValue: 10, maxDiscount: null },
      500
    ),
    50
  );
  assert.equal(
    calculateCouponDiscount(
      { discountType: "PERCENT", discountValue: 50, maxDiscount: 30 },
      500
    ),
    30
  );
  assert.equal(
    calculateCouponDiscount(
      { discountType: "FIXED", discountValue: 1000, maxDiscount: null },
      300
    ),
    300
  );
  assert.equal(
    calculateCouponDiscount(
      { discountType: "FIXED", discountValue: -10, maxDiscount: null },
      300
    ),
    0
  );
  assert.equal(
    calculateCouponDiscount(
      { discountType: "PERCENT", discountValue: 10, maxDiscount: 0 },
      500
    ),
    0
  );
});
