import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { addressSchema } from "@/lib/validation";
import { rejectCrossSiteRequest } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function GET() {
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const addresses = await prisma.address.findMany({
    where: { userId: user.id },
    orderBy: { isDefault: "desc" },
  });
  return NextResponse.json({ addresses });
}

export async function POST(req: Request) {
  const crossSite = rejectCrossSiteRequest(req);
  if (crossSite) return crossSite;
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = enforceRateLimit(req, "addresses", 30, 60_000, user.id);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = addressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid address" },
        { status: 400 }
      );
    }

    const { isDefault, ...data } = parsed.data;

    let defaultFlag = !!isDefault;
    if (defaultFlag) {
      await prisma.address.updateMany({
        where: { userId: user.id },
        data: { isDefault: false },
      });
    } else {
      const count = await prisma.address.count({ where: { userId: user.id } });
      defaultFlag = count === 0;
    }

    const address = await prisma.address.create({
      data: { ...data, userId: user.id, isDefault: defaultFlag },
    });

    return NextResponse.json({ address }, { status: 201 });
  } catch (error) {
    console.error("create address error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
