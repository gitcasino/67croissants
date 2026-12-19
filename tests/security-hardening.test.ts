import { test } from "node:test";
import assert from "node:assert/strict";
import { rejectCrossSiteRequest, getClientIp } from "../lib/http";
import { cardSchema, upiSchema } from "../lib/validation";

function reqWith(headers: Record<string, string>) {
  return new Request("https://trusted.example.com/api", { headers });
}

test("rejectCrossSiteRequest allows the configured production origin", () => {
  process.env.NEXT_PUBLIC_APP_URL = "https://trusted.example.com";
  const res = rejectCrossSiteRequest(reqWith({ origin: "https://trusted.example.com" }));
  assert.equal(res, null);
});

test("rejectCrossSiteRequest rejects an untrusted external origin", () => {
  process.env.NEXT_PUBLIC_APP_URL = "https://trusted.example.com";
  const res = rejectCrossSiteRequest(reqWith({ origin: "https://evil.com" }));
  assert.ok(res, "expected a 403 response");
  assert.equal(res.status, 403);
});

test("rejectCrossSiteRequest rejects a spoofed Host header", () => {
  process.env.NEXT_PUBLIC_APP_URL = "https://trusted.example.com";
  const res = rejectCrossSiteRequest(
    reqWith({ origin: "https://evil.com", host: "evil.com" })
  );
  assert.ok(res);
  assert.equal(res.status, 403);
});

test("rejectCrossSiteRequest allows requests without an origin", () => {
  process.env.NEXT_PUBLIC_APP_URL = "https://trusted.example.com";
  const res = rejectCrossSiteRequest(reqWith({}));
  assert.equal(res, null);
});

test("getClientIp ignores spoofed X-Forwarded-For", () => {
  const req = reqWith({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" });
  assert.equal(getClientIp(req), "unknown");
});

test("getClientIp uses trusted platform header", () => {
  const req = reqWith({ "x-vercel-forwarded-for": "1.2.3.4" });
  assert.equal(getClientIp(req), "1.2.3.4");
});

test("getClientIp falls back to x-real-ip", () => {
  const req = reqWith({ "x-real-ip": "9.9.9.9" });
  assert.equal(getClientIp(req), "9.9.9.9");
});

test("cardSchema accepts a valid Luhn number and future expiry", () => {
  const result = cardSchema.safeParse({
    name: "Test User",
    number: "4242424242424242",
    expiry: "12/30",
    cvv: "123",
  });
  assert.equal(result.success, true);
});

test("cardSchema rejects a number failing Luhn", () => {
  const result = cardSchema.safeParse({
    name: "Test User",
    number: "4242424242424241",
    expiry: "12/30",
    cvv: "123",
  });
  assert.equal(result.success, false);
});

test("cardSchema rejects an expired expiry", () => {
  const result = cardSchema.safeParse({
    name: "Test User",
    number: "4242424242424242",
    expiry: "01/20",
    cvv: "123",
  });
  assert.equal(result.success, false);
});

test("upiSchema accepts a valid UPI ID", () => {
  const result = upiSchema.safeParse({ upiId: "name@upi" });
  assert.equal(result.success, true);
});

test("upiSchema rejects a malformed UPI ID", () => {
  const result = upiSchema.safeParse({ upiId: "not-an-upi" });
  assert.equal(result.success, false);
});

test("rejectCrossSiteRequest rejects a cookie-authenticated request without Origin", () => {
  process.env.NEXT_PUBLIC_APP_URL = "https://trusted.example.com";
  const req = new Request("https://trusted.example.com/api", {
    method: "POST",
    headers: { cookie: "session=abc" },
  });
  const res = rejectCrossSiteRequest(req);
  assert.ok(res, "expected a 403 response");
  assert.equal(res.status, 403);
});

test("rejectCrossSiteRequest allows a request without Origin when no cookie is present", () => {
  process.env.NEXT_PUBLIC_APP_URL = "https://trusted.example.com";
  const req = new Request("https://trusted.example.com/api", { method: "POST" });
  const res = rejectCrossSiteRequest(req);
  assert.equal(res, null);
});
