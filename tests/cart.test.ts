import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_CART_QUANTITY,
  clampCartQuantity,
  mergeCartQuantities,
} from "../lib/cart";
import { CartError, normalizeCartInput } from "../lib/services/cart";

test("clampCartQuantity normalizes invalid and excessive values", () => {
  assert.equal(clampCartQuantity(0), 0);
  assert.equal(clampCartQuantity(-4), 0);
  assert.equal(clampCartQuantity(Number.NaN), 0);
  assert.equal(clampCartQuantity(2.9), 2);
  assert.equal(clampCartQuantity(MAX_CART_QUANTITY + 20), MAX_CART_QUANTITY);
});

test("mergeCartQuantities sums duplicate products and caps quantities", () => {
  assert.deepEqual(
    mergeCartQuantities(
      [
        { productId: "a", quantity: 2 },
        { productId: "b", quantity: 1 },
      ],
      [
        { productId: "a", quantity: 3 },
        { productId: "a", quantity: 2 },
      ]
    ),
    [
      { productId: "a", quantity: 7 },
      { productId: "b", quantity: 1 },
    ]
  );
});

test("mergeCartQuantities skips invalid lines and caps at the maximum", () => {
  assert.deepEqual(
    mergeCartQuantities(
      [
        { productId: "", quantity: 1 },
        { productId: "a", quantity: 0 },
        { productId: "b", quantity: -2 },
        { productId: "c", quantity: MAX_CART_QUANTITY },
        { productId: "c", quantity: 50 },
      ],
      []
    ),
    [{ productId: "c", quantity: MAX_CART_QUANTITY }]
  );
});

test("normalizeCartInput trims ids, ignores malformed lines, and dedupes", () => {
  assert.deepEqual(
    normalizeCartInput([
      { productId: " a ", quantity: "2" },
      { productId: "a", quantity: 3 },
      { productId: "", quantity: 1 },
      { productId: "b", quantity: "not-a-number" },
      { productId: "c", quantity: -1 },
      null,
    ]),
    [{ productId: "a", quantity: 5 }]
  );
});

test("normalizeCartInput rejects a non-array payload", () => {
  assert.throws(
    () => normalizeCartInput({ items: [] }),
    (error: unknown) =>
      error instanceof CartError && error.code === "INVALID_CART"
  );
});
