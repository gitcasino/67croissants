import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const wishlist = await prisma.wishlist.findUnique({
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
              category: { select: { slug: true } },
            },
          },
        },
      },
    },
  });
  return NextResponse.json({ items: wishlist?.items ?? [] });
}

export async function POST(req: Request) {
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const productId = String(body.productId || "");
    if (!productId) {
      return NextResponse.json({ error: "Product required" }, { status: 400 });
    }
    const product = await prisma.product.findUnique({
      where: { id: productId, isActive: true },
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    let wishlist = await prisma.wishlist.findUnique({ where: { userId: user.id } });
    if (!wishlist) {
      wishlist = await prisma.wishlist.create({ data: { userId: user.id } });
    }

    const existing = await prisma.wishlistItem.findUnique({
      where: {
        wishlistId_productId: { wishlistId: wishlist.id, productId },
      },
    });

    let inWishlist: boolean;
    if (existing) {
      await prisma.wishlistItem.delete({ where: { id: existing.id } });
      inWishlist = false;
    } else {
      await prisma.wishlistItem.create({
        data: { wishlistId: wishlist.id, productId },
      });
      inWishlist = true;
    }

    return NextResponse.json({ inWishlist });
  } catch (error) {
    console.error("wishlist error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
