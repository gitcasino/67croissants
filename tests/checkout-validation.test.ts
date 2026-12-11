import test from "node:test";
import assert from "node:assert/strict";
import { cardSchema, checkoutSchema } from "../lib/validation";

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
