import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { OrderStatus } from "@prisma/client";

type Params = { params: { id: string } };

export async function PATCH(req: Request, { params }: Params) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const status = body.status as OrderStatus;
    if (!Object.values(OrderStatus).includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    const data: any = { status };
    if (status === "OUT_FOR_DELIVERY") {
      data.deliveryAgent = body.deliveryAgent || data.deliveryAgent;
    }
    const order = await prisma.order.update({
      where: { id: params.id },
      data,
      include: { user: true },
    });
    return NextResponse.json({ order });
  } catch (error) {
    console.error("admin order update error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
