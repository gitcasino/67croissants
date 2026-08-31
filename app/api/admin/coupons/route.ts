import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { couponSchema } from "@/lib/validation";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const coupons = await prisma.coupon.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { usages: true } } },
  });
  return NextResponse.json({ coupons });
}

export async function POST(req: Request) {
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
    const code = data.code.toUpperCase();
    const existing = await prisma.coupon.findUnique({ where: { code } });
    if (existing) {
      return NextResponse.json({ error: "Coupon code already exists" }, { status: 409 });
    }
    const coupon = await prisma.coupon.create({
      data: {
        code,
        description: data.description || null,
        discountType: data.discountType,
        discountValue: data.discountValue,
        minOrder: data.minOrder ?? 0,
        maxDiscount: data.maxDiscount ?? null,
        maxUsage: data.maxUsage ?? null,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        isActive: data.isActive ?? true,
      },
    });
    return NextResponse.json({ coupon }, { status: 201 });
  } catch (error) {
    console.error("admin coupon create error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
