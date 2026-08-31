import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { couponSchema } from "@/lib/validation";

type Params = { params: { id: string } };

export async function PATCH(req: Request, { params }: Params) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const parsed = couponSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid coupon" },
        { status: 400 }
      );
    }
    const data = parsed.data;
    const coupon = await prisma.coupon.update({
      where: { id: params.id },
      data: {
        description: data.description ?? null,
        discountType: data.discountType,
        discountValue: data.discountValue,
        minOrder: data.minOrder ?? 0,
        maxDiscount: data.maxDiscount ?? null,
        maxUsage: data.maxUsage ?? null,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        isActive: data.isActive ?? true,
      },
    });
    return NextResponse.json({ coupon });
  } catch (error) {
    console.error("admin coupon update error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    await prisma.coupon.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("admin coupon delete error", error);
    return NextResponse.json({ error: "Could not delete coupon" }, { status: 400 });
  }
}
