import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  MAX_CART_QUANTITY,
  clampCartQuantity,
  mergeCartQuantities,
  type CartQuantityLine,
} from "@/lib/cart";

async function acquireCartLock(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('cart:${userId}'))`;
}

export type CartErrorCode =
  | "INVALID_CART"
  | "INVALID_QUANTITY"
  | "PRODUCT_UNAVAILABLE"
  | "INSUFFICIENT_STOCK";

export class CartError extends Error {
  code: CartErrorCode;
  status: number;

  constructor(code: CartErrorCode, message: string, status = 400) {
    super(message);
    this.name = "CartError";
    this.code = code;
    this.status = status;
  }
}

export type CartItemView = {
  quantity: number;
  product: {
    id: string;
    name: string;
    brand: string;
    image: string | null;
    unit: string;
    price: number;
    mrp: number;
    slug: string;
    stock: number;
  };
};

const productSelect = {
  id: true,
  name: true,
  brand: true,
  image: true,
  unit: true,
  price: true,
  mrp: true,
  slug: true,
  inventory: { select: { stock: true } },
} as const;

async function loadCartByUser(
  client: Prisma.TransactionClient | PrismaClient,
  userId: string
) {
  return client.cart.findUnique({
    where: { userId },
    include: {
      items: {
        include: {
          product: { select: productSelect },
        },
        orderBy: { productId: "asc" },
      },
    },
  });
}

function serializeCart(
  cart: Awaited<ReturnType<typeof loadCartByUser>>
): CartItemView[] {
  return (cart?.items ?? []).map((item) => ({
    quantity: item.quantity,
    product: {
      id: item.product.id,
      name: item.product.name,
      brand: item.product.brand,
      image: item.product.image,
      unit: item.product.unit,
      price: item.product.price,
      mrp: item.product.mrp,
      slug: item.product.slug,
      stock: item.product.inventory?.stock ?? 0,
    },
  }));
}

export function normalizeCartInput(items: unknown): CartQuantityLine[] {
  if (!Array.isArray(items)) {
    throw new CartError("INVALID_CART", "Invalid cart");
  }

  const requested: CartQuantityLine[] = [];
  for (const item of items.slice(0, 100)) {
    if (typeof item !== "object" || item === null) continue;
    const productId = (item as { productId?: unknown }).productId;
    const quantity = Number((item as { quantity?: unknown }).quantity);
    if (typeof productId !== "string" || !productId.trim()) continue;
    if (!Number.isFinite(quantity)) continue;
    requested.push({ productId: productId.trim(), quantity });
  }

  return mergeCartQuantities(requested);
}

async function resolveAvailableLines(
  client: Prisma.TransactionClient | PrismaClient,
  requested: CartQuantityLine[]
): Promise<CartQuantityLine[]> {
  if (requested.length === 0) return [];

  const products = await client.product.findMany({
    where: { id: { in: requested.map((line) => line.productId) } },
    select: {
      id: true,
      isActive: true,
      inventory: { select: { stock: true } },
    },
  });
  const available = new Map(products.map((product) => [product.id, product]));

  return requested.flatMap((line) => {
    const product = available.get(line.productId);
    if (!product?.isActive) return [];
    const stock = product.inventory?.stock ?? 0;
    if (stock <= 0) return [];
    const quantity = Math.min(line.quantity, stock, MAX_CART_QUANTITY);
    if (quantity <= 0) return [];
    return [{ productId: product.id, quantity }];
  });
}

async function writeCartItems(
  tx: Prisma.TransactionClient,
  cartId: string,
  lines: CartQuantityLine[]
) {
  await tx.cartItem.deleteMany({ where: { cartId } });
  if (lines.length > 0) {
    await tx.cartItem.createMany({
      data: lines.map((line) => ({
        cartId,
        productId: line.productId,
        quantity: line.quantity,
      })),
    });
  }
}

export async function getCart(
  userId: string,
  db: PrismaClient = prisma
): Promise<CartItemView[]> {
  return serializeCart(await loadCartByUser(db, userId));
}

export async function replaceCart(
  userId: string,
  items: unknown,
  db: PrismaClient = prisma
): Promise<CartItemView[]> {
  const requested = normalizeCartInput(items);

  const cart = await db.$transaction(async (tx) => {
    await acquireCartLock(tx, userId);
    const current = await tx.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
    const lines = await resolveAvailableLines(tx, requested);
    await writeCartItems(tx, current.id, lines);
    return loadCartByUser(tx, userId);
  });

  return serializeCart(cart);
}

export async function addCartItem(
  userId: string,
  productId: string,
  quantity: number,
  db: PrismaClient = prisma
): Promise<CartItemView[]> {
  const amount = clampCartQuantity(quantity);
  if (amount <= 0) {
    throw new CartError("INVALID_QUANTITY", "Quantity must be at least 1");
  }

  const cart = await db.$transaction(async (tx) => {
    await acquireCartLock(tx, userId);
    const product = await tx.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        isActive: true,
        inventory: { select: { stock: true } },
      },
    });
    if (!product?.isActive) {
      throw new CartError(
        "PRODUCT_UNAVAILABLE",
        "This product is no longer available",
        409
      );
    }

    const stock = product.inventory?.stock ?? 0;
    if (stock <= 0) {
      throw new CartError(
        "INSUFFICIENT_STOCK",
        "This product is out of stock",
        409
      );
    }

    const current = await tx.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
    const existing = await tx.cartItem.findUnique({
      where: {
        cartId_productId: { cartId: current.id, productId: product.id },
      },
      select: { quantity: true },
    });
    const nextQuantity = Math.min(
      (existing?.quantity ?? 0) + amount,
      stock,
      MAX_CART_QUANTITY
    );

    await tx.cartItem.upsert({
      where: {
        cartId_productId: { cartId: current.id, productId: product.id },
      },
      update: { quantity: nextQuantity },
      create: {
        cartId: current.id,
        productId: product.id,
        quantity: nextQuantity,
      },
    });

    return loadCartByUser(tx, userId);
  });

  return serializeCart(cart);
}

export async function updateCartItem(
  userId: string,
  productId: string,
  quantity: number,
  db: PrismaClient = prisma
): Promise<CartItemView[]> {
  const amount = clampCartQuantity(quantity);
  if (amount <= 0) {
    return removeCartItem(userId, productId, db);
  }

  const cart = await db.$transaction(async (tx) => {
    await acquireCartLock(tx, userId);
    const product = await tx.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        isActive: true,
        inventory: { select: { stock: true } },
      },
    });
    if (!product?.isActive) {
      throw new CartError(
        "PRODUCT_UNAVAILABLE",
        "This product is no longer available",
        409
      );
    }

    const stock = product.inventory?.stock ?? 0;
    if (stock <= 0) {
      throw new CartError(
        "INSUFFICIENT_STOCK",
        "This product is out of stock",
        409
      );
    }

    const current = await tx.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
    const nextQuantity = Math.min(amount, stock, MAX_CART_QUANTITY);

    await tx.cartItem.upsert({
      where: {
        cartId_productId: { cartId: current.id, productId: product.id },
      },
      update: { quantity: nextQuantity },
      create: {
        cartId: current.id,
        productId: product.id,
        quantity: nextQuantity,
      },
    });

    return loadCartByUser(tx, userId);
  });

  return serializeCart(cart);
}

export async function removeCartItem(
  userId: string,
  productId: string,
  db: PrismaClient = prisma
): Promise<CartItemView[]> {
  return db.$transaction(async (tx) => {
    await acquireCartLock(tx, userId);
    const cart = await tx.cart.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (cart) {
      await tx.cartItem.deleteMany({
        where: { cartId: cart.id, productId },
      });
    }
    return loadCartByUser(tx, userId);
  }).then((cart) => serializeCart(cart));
}

export async function clearCart(
  userId: string,
  db: PrismaClient = prisma
): Promise<CartItemView[]> {
  return db.$transaction(async (tx) => {
    await acquireCartLock(tx, userId);
    const cart = await tx.cart.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (cart) {
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    }
    return [];
  });
}

export async function mergeCart(
  userId: string,
  guestItems: unknown,
  db: PrismaClient = prisma
): Promise<CartItemView[]> {
  const guest = normalizeCartInput(guestItems);
  if (guest.length === 0) {
    return getCart(userId, db);
  }

  const cart = await db.$transaction(async (tx) => {
    await acquireCartLock(tx, userId);
    const existingCart = await loadCartByUser(tx, userId);
    const existing = (existingCart?.items ?? []).map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
    }));
    const merged = mergeCartQuantities(existing, guest);
    const current = await tx.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
    const lines = await resolveAvailableLines(tx, merged);
    await writeCartItems(tx, current.id, lines);
    return loadCartByUser(tx, userId);
  });

  return serializeCart(cart);
}
