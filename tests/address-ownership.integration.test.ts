import { PrismaClient } from "@prisma/client";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createPatchHandler, createDeleteHandler } from "../app/api/addresses/[id]/route";

const DB_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:55432/croissants_test?schema=public";

process.env.NEXT_PUBLIC_APP_URL = "https://test.example.com";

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

function makeRequest(method: "PATCH" | "DELETE", body?: unknown) {
  const headers: Record<string, string> = {
    origin: "https://test.example.com",
  };
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request("https://test.example.com/api/addresses/addr-1", {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

test("address PATCH and DELETE ownership enforcement", async () => {
  await cleanDatabase();
  const prisma = new PrismaClient({ datasources: { db: { url: DB_URL } } });
  try {
    // Create two users and one address owned by userA.
    const userA = await prisma.user.create({
      data: { id: "user-a", name: "A", email: "a@test.local", passwordHash: "x" },
    });
    const userB = await prisma.user.create({
      data: { id: "user-b", name: "B", email: "b@test.local", passwordHash: "x" },
    });
    const address = await prisma.address.create({
      data: {
        id: "addr-1",
        userId: userA.id,
        label: "Home",
        fullName: "A",
        phone: "1234567890",
        line1: "1 Street",
        city: "City",
        state: "State",
        pincode: "111111",
      },
    });

    const patchHandler = createPatchHandler({
      requireAuth: async () => ({ id: userA.id }),
      db: prisma,
    });
    const deleteHandler = createDeleteHandler({
      requireAuth: async () => ({ id: userA.id }),
      db: prisma,
    });

    // 1. User A can update their own address.
    const patchResA = await patchHandler(
      makeRequest("PATCH", { label: "Updated" }),
      makeParams(address.id)
    );
    assert.equal(patchResA.status, 200);
    const updatedA = await prisma.address.findUnique({ where: { id: address.id } });
    assert.equal(updatedA?.label, "Updated");

    // 2. User B cannot update User A's address.
    const patchHandlerB = createPatchHandler({
      requireAuth: async () => ({ id: userB.id }),
      db: prisma,
    });
    const patchResB = await patchHandlerB(
      makeRequest("PATCH", { label: "Hacked" }),
      makeParams(address.id)
    );
    assert.equal(patchResB.status, 404);
    const unchanged = await prisma.address.findUnique({ where: { id: address.id } });
    assert.equal(unchanged?.label, "Updated", "address must be unchanged");

    // 4. Nonexistent address returns 404.
    const patchResMissing = await patchHandler(
      makeRequest("PATCH", { label: "X" }),
      makeParams("nonexistent")
    );
    assert.equal(patchResMissing.status, 404);

    // 5. User A can delete their own address.
    const deleteResA = await deleteHandler(
      makeRequest("DELETE"),
      makeParams(address.id)
    );
    assert.equal(deleteResA.status, 200);
    const deleted = await prisma.address.findUnique({ where: { id: address.id } });
    assert.equal(deleted, null);

    // Re-create the address for the delete test.
    const address2 = await prisma.address.create({
      data: {
        id: address.id,
        userId: userA.id,
        label: "Home",
        fullName: "A",
        phone: "1234567890",
        line1: "1 Street",
        city: "City",
        state: "State",
        pincode: "111111",
      },
    });

    // 6. User B cannot delete User A's address.
    const deleteHandlerB = createDeleteHandler({
      requireAuth: async () => ({ id: userB.id }),
      db: prisma,
    });
    const deleteResB = await deleteHandlerB(
      makeRequest("DELETE"),
      makeParams(address2.id)
    );
    assert.equal(deleteResB.status, 404);
    const stillExists = await prisma.address.findUnique({ where: { id: address2.id } });
    assert.ok(stillExists, "address must still exist");

    // 7. Nonexistent address delete returns 404.
    const deleteResMissing = await deleteHandler(
      makeRequest("DELETE"),
      makeParams("nonexistent")
    );
    assert.equal(deleteResMissing.status, 404);

    // Unauthenticated PATCH and DELETE return 401.
    const patchNoAuth = await createPatchHandler({
      requireAuth: async () => null,
      db: prisma,
    })(makeRequest("PATCH", { label: "X" }), makeParams(address2.id));
    assert.equal(patchNoAuth.status, 401);
    const deleteNoAuth = await createDeleteHandler({
      requireAuth: async () => null,
      db: prisma,
    })(makeRequest("DELETE"), makeParams(address2.id));
    assert.equal(deleteNoAuth.status, 401);

    // Address still exists (unauthenticated attempts did not mutate).
    const finalAddress = await prisma.address.findUnique({ where: { id: address2.id } });
    assert.ok(finalAddress, "address must still exist");
  } finally {
    await prisma.$disconnect();
  }
});
