import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { productSchema } from "@/lib/validation";
import { calculateDiscount } from "@/lib/utils";

type Params = { params: { id: string } };

export async function PATCH(req: Request, { params }: Params) {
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
    const discountPct = calculateDiscount(data.mrp, data.price);

    const product = await prisma.product.update({
      where: { id: params.id },
      data: {
        name: data.name,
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
          upsert: {
            create: { sku: data.sku, stock: data.stock, reorderPoint: data.reorderPoint ?? 10 },
            update: { sku: data.sku, stock: data.stock, reorderPoint: data.reorderPoint ?? 10 },
          },
        },
      },
      include: { inventory: true, category: true },
    });
    return NextResponse.json({ product });
  } catch (error) {
    console.error("admin product update error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    await prisma.product.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("admin product delete error", error);
    return NextResponse.json({ error: "Could not delete product" }, { status: 400 });
  }
}
