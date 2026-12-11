import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { MAX_CART_QUANTITY, mergeCartQuantities } from "@/lib/cart";
import { rejectCrossSiteRequest } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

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

async function loadCart(userId: string) {
  return prisma.cart.findUnique({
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
  cart: Awaited<ReturnType<typeof loadCart>>
): Array<{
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
}> {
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

export async function GET() {
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cart = await loadCart(user.id);
  return NextResponse.json({ items: serializeCart(cart) });
}

export async function PUT(req: Request) {
  const crossSite = rejectCrossSiteRequest(req);
  if (crossSite) return crossSite;
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = enforceRateLimit(req, "cart-sync", 120, 60_000, user.id);
  if (limited) return limited;

  try {
    const body = await req.json();
    if (!Array.isArray(body.items)) {
      return NextResponse.json({ error: "Invalid cart" }, { status: 400 });
    }

    const requested = mergeCartQuantities(
      body.items
        .slice(0, 100)
        .filter(
          (item: unknown): item is { productId: string; quantity: number } =>
            typeof item === "object" &&
            item !== null &&
            typeof (item as { productId?: unknown }).productId === "string" &&
            Number.isFinite(
              Number((item as { quantity?: unknown }).quantity)
            )
        )
        .map((item: { productId: string; quantity: number }) => ({
          productId: item.productId,
          quantity: item.quantity,
        }))
    );

    const cart = await prisma.cart.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id },
    });

    await prisma.$transaction(async (tx) => {
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      for (const line of requested) {
        const product = await tx.product.findUnique({
          where: { id: line.productId },
          select: {
            id: true,
            isActive: true,
            inventory: { select: { stock: true } },
          },
        });
        if (!product || !product.isActive) continue;

        const stock = product.inventory?.stock ?? 0;
        if (stock <= 0) continue;

        await tx.cartItem.create({
          data: {
            cartId: cart.id,
            productId: product.id,
            quantity: Math.min(line.quantity, stock, MAX_CART_QUANTITY),
          },
        });
      }
    });

    const fresh = await loadCart(user.id);
    return NextResponse.json({ success: true, items: serializeCart(fresh) });
  } catch (error) {
    console.error("cart sync error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
