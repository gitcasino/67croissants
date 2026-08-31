import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { cartItemSchema } from "@/lib/validation";

export async function GET() {
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cart = await prisma.cart.findUnique({
    where: { userId: user.id },
    include: {
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              brand: true,
              image: true,
              unit: true,
              price: true,
              mrp: true,
              slug: true,
            },
          },
        },
      },
    },
  });

  return NextResponse.json({
    items: cart?.items ?? [],
  });
}

export async function PUT(req: Request) {
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const items = body.items ?? [];
    if (!Array.isArray(items)) {
      return NextResponse.json({ error: "Invalid cart" }, { status: 400 });
    }

    let cart = await prisma.cart.findUnique({ where: { userId: user.id } });
    if (!cart) {
      cart = await prisma.cart.create({ data: { userId: user.id } });
    }

    // Clear existing and upsert
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    for (const item of items) {
      const parsed = cartItemSchema.safeParse(item);
      if (!parsed.success) continue;
      const product = await prisma.product.findUnique({
        where: { id: parsed.data.productId },
        select: { id: true, isActive: true },
      });
      if (!product || !product.isActive) continue;
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId: parsed.data.productId,
          quantity: parsed.data.quantity,
        },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("cart sync error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
