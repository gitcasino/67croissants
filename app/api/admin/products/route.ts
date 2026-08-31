import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { productSchema } from "@/lib/validation";
import { slugify, calculateDiscount } from "@/lib/utils";

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") || "";
  const categoryId = searchParams.get("categoryId") || "";

  const products = await prisma.product.findMany({
    where: {
      AND: [
        search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { brand: { contains: search, mode: "insensitive" } },
              ],
            }
          : {},
        categoryId ? { categoryId } : {},
      ],
    },
    include: {
      category: true,
      inventory: true,
      _count: { select: { orderItems: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ products });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product data" },
        { status: 400 }
      );
    }
    const data = parsed.data;
    const slug = slugify(data.name) + "-" + Math.random().toString(36).slice(2, 6);
    const discountPct = calculateDiscount(data.mrp, data.price);

    const product = await prisma.product.create({
      data: {
        name: data.name,
        slug,
        brand: data.brand,
        description: data.description,
        image: data.image || null,
        unit: data.unit,
        price: data.price,
        mrp: data.mrp,
        discountPct,
        categoryId: data.categoryId,
        isActive: data.isActive ?? true,
        isFeatured: data.isFeatured ?? false,
        isPopular: data.isPopular ?? false,
        isNew: data.isNew ?? false,
        nutritionalInfo: data.nutritionalInfo || null,
        inventory: {
          create: {
            sku: data.sku,
            stock: data.stock,
            reorderPoint: data.reorderPoint ?? 10,
          },
        },
      },
      include: { inventory: true, category: true },
    });
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    console.error("admin product create error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
