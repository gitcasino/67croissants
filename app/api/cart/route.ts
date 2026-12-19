import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { rejectCrossSiteRequest } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  CartError,
  addCartItem,
  clearCart,
  getCart,
  removeCartItem,
  replaceCart,
  updateCartItem,
} from "@/lib/services/cart";
import {
  cartLineInputSchema,
  cartReplaceSchema,
  cartUpdateSchema,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

function cartErrorResponse(error: unknown) {
  if (error instanceof CartError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status }
    );
  }
  console.error("cart error", error);
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}

export async function GET() {
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    return NextResponse.json({ items: await getCart(user.id) });
  } catch (error) {
    return cartErrorResponse(error);
  }
}

export async function POST(req: Request) {
  const crossSite = rejectCrossSiteRequest(req);
  if (crossSite) return crossSite;
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = enforceRateLimit(req, "cart-write", 120, 60_000, user.id);
  if (limited) return limited;

  try {
    const parsed = cartLineInputSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cart item" }, { status: 400 });
    }
    return NextResponse.json({
      items: await addCartItem(
        user.id,
        parsed.data.productId,
        parsed.data.quantity
      ),
    });
  } catch (error) {
    return cartErrorResponse(error);
  }
}

export async function PUT(req: Request) {
  const crossSite = rejectCrossSiteRequest(req);
  if (crossSite) return crossSite;
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = enforceRateLimit(req, "cart-write", 120, 60_000, user.id);
  if (limited) return limited;

  try {
    const parsed = cartReplaceSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cart" }, { status: 400 });
    }
    return NextResponse.json({
      success: true,
      items: await replaceCart(user.id, parsed.data.items),
    });
  } catch (error) {
    return cartErrorResponse(error);
  }
}

export async function PATCH(req: Request) {
  const crossSite = rejectCrossSiteRequest(req);
  if (crossSite) return crossSite;
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = enforceRateLimit(req, "cart-write", 120, 60_000, user.id);
  if (limited) return limited;

  try {
    const parsed = cartUpdateSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cart item" }, { status: 400 });
    }
    return NextResponse.json({
      items: await updateCartItem(
        user.id,
        parsed.data.productId,
        parsed.data.quantity
      ),
    });
  } catch (error) {
    return cartErrorResponse(error);
  }
}

export async function DELETE(req: Request) {
  const crossSite = rejectCrossSiteRequest(req);
  if (crossSite) return crossSite;
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = enforceRateLimit(req, "cart-write", 120, 60_000, user.id);
  if (limited) return limited;

  try {
    const productId = new URL(req.url).searchParams.get("productId");
    return NextResponse.json({
      items: productId
        ? await removeCartItem(user.id, productId)
        : await clearCart(user.id),
    });
  } catch (error) {
    return cartErrorResponse(error);
  }
}
