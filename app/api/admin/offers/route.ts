import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { offerSchema } from "@/lib/validation";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const offers = await prisma.offer.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      categories: { include: { category: true } },
      products: true,
      coupon: true,
    },
  });
  return NextResponse.json({ offers });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const parsed = offerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid offer" },
        { status: 400 }
      );
    }
    const data = parsed.data;
    const offer = await prisma.offer.create({
      data: {
        title: data.title,
        description: data.description || null,
        discountType: data.discountType,
        discountValue: data.discountValue,
        minOrder: data.minOrder ?? 0,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        isActive: data.isActive ?? true,
        sortOrder: 0,
      },
      include: { categories: true },
    });
    return NextResponse.json({ offer }, { status: 201 });
  } catch (error) {
    console.error("admin offer create error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
