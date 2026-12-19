import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { rejectCrossSiteRequest } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { CartError, mergeCart } from "@/lib/services/cart";
import { cartMergeSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const crossSite = rejectCrossSiteRequest(req);
  if (crossSite) return crossSite;
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = enforceRateLimit(req, "cart-merge", 30, 60_000, user.id);
  if (limited) return limited;

  try {
    const parsed = cartMergeSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cart" }, { status: 400 });
    }
    return NextResponse.json({
      items: await mergeCart(user.id, parsed.data.items),
    });
  } catch (error) {
    if (error instanceof CartError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error("cart merge error", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}
