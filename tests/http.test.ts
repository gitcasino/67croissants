import { test } from "node:test";
import assert from "node:assert/strict";
import { rejectCrossSiteRequest } from "../lib/http";
import { enforceRateLimit } from "../lib/rate-limit";

function request(headers: Record<string, string> = {}) {
  return new Request("https://shop.example.com/api/test", {
    method: "POST",
    headers,
  });
}

test("rejectCrossSiteRequest allows a request whose origin matches the configured trusted origin", () => {
  process.env.NEXT_PUBLIC_APP_URL = "https://shop.example.com";
  const result = rejectCrossSiteRequest(
    request({ origin: "https://shop.example.com" })
  );
  assert.equal(result, null);
});

test("rejectCrossSiteRequest allows requests without an origin", () => {
  assert.equal(rejectCrossSiteRequest(request()), null);
});

test("rejectCrossSiteRequest blocks cross-site requests", () => {
  const result = rejectCrossSiteRequest(
    request({ origin: "https://evil.example.com", host: "shop.example.com" })
  );
  assert.equal(result?.status, 403);
});

test("enforceRateLimit blocks after the configured limit", () => {
  const req = request({ "x-forwarded-for": "203.0.113.10" });
  assert.equal(enforceRateLimit(req, "test-limit", 2, 60_000), null);
  assert.equal(enforceRateLimit(req, "test-limit", 2, 60_000), null);
  const blocked = enforceRateLimit(req, "test-limit", 2, 60_000);
  assert.equal(blocked?.status, 429);
  assert.ok(blocked?.headers.get("Retry-After"));
});
