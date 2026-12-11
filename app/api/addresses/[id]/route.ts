import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { addressUpdateSchema } from "@/lib/validation";
import { rejectCrossSiteRequest } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const crossSite = rejectCrossSiteRequest(req);
  if (crossSite) return crossSite;
  const { id } = await params;
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = enforceRateLimit(req, "addresses", 30, 60_000, user.id);
  if (limited) return limited;
  try {
    const address = await prisma.address.findFirst({
      where: { id, userId: user.id },
    });
    if (!address) {
      return NextResponse.json({ error: "Address not found" }, { status: 404 });
    }
    const body = await req.json();
    const parsed = addressUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid address" },
        { status: 400 }
      );
    }

    const { isDefault, ...rest } = parsed.data;
    if (isDefault) {
      await prisma.address.updateMany({
        where: { userId: user.id },
        data: { isDefault: false },
      });
    }
    const updated = await prisma.address.update({
      where: { id },
      data: {
        ...rest,
        ...(isDefault === undefined ? {} : { isDefault }),
      },
    });
    return NextResponse.json({ address: updated });
  } catch (error) {
    console.error("update address error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: Params) {
  const crossSite = rejectCrossSiteRequest(req);
  if (crossSite) return crossSite;
  const { id } = await params;
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = enforceRateLimit(req, "addresses", 30, 60_000, user.id);
  if (limited) return limited;
  const address = await prisma.address.findFirst({
    where: { id, userId: user.id },
  });
  if (!address) {
    return NextResponse.json({ error: "Address not found" }, { status: 404 });
  }
  await prisma.address.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
