import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { validateCoupon } from "@/lib/services/orders";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const code = String(body.code || "").trim();
    if (!code) {
      return NextResponse.json({ error: "Enter a coupon code" }, { status: 400 });
    }
    const subtotal = Number(body.subtotal || 0);
    if (Number.isNaN(subtotal)) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }

    const result = await validateCoupon(code, subtotal, user.id);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    // Fetch latest only used count
    const coupon = await prisma.coupon.findUnique({ where: { code: code.toUpperCase() } });
    return NextResponse.json({
      code: result.coupon.code,
      discount: result.discount,
      description: result.coupon.description,
      active: coupon?.isActive,
    });
  } catch (error) {
    console.error("coupon validate error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
