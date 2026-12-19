import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { checkoutSchema, upiSchema, cardSchema } from "@/lib/validation";
import { CheckoutError, placeOrder } from "@/lib/services/checkout";
import { rejectCrossSiteRequest } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const crossSite = rejectCrossSiteRequest(req);
  if (crossSite) return crossSite;
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json(
      { error: "Please login to place an order", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }
  const limited = enforceRateLimit(req, "checkout", 10, 60_000, user.id);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid checkout details",
          code: "INVALID_CHECKOUT",
        },
        { status: 400 }
      );
    }

    const {
      paymentMethod,
      idempotencyKey: bodyIdempotencyKey,
      ...checkout
    } = parsed.data;
    const headerKey = req.headers.get("idempotency-key")?.trim();
    const idempotencyKey =
      bodyIdempotencyKey?.trim() ||
      (headerKey && headerKey.length >= 16 && headerKey.length <= 128
        ? headerKey
        : null);

    if (!idempotencyKey) {
      return NextResponse.json(
        {
          error: "A checkout idempotency key is required",
          code: "IDEMPOTENCY_KEY_REQUIRED",
        },
        { status: 400 }
      );
    }

    let cardNumber: string | undefined;
    if (paymentMethod === "UPI") {
      const upi = upiSchema.safeParse(body);
      if (!upi.success) {
        return NextResponse.json(
          { error: "Enter a valid UPI ID", code: "INVALID_PAYMENT_DETAILS" },
          { status: 400 }
        );
      }
    }
    if (paymentMethod === "CARD") {
      const rawCard =
        typeof body.card === "object" && body.card !== null
          ? body.card
          : body;
      const card = cardSchema.safeParse({
        name: rawCard.name,
        number: String(rawCard.number ?? body.cardNumber ?? "").replace(
          /\s/g,
          ""
        ),
        expiry: rawCard.expiry,
        cvv: String(rawCard.cvv ?? ""),
      });
      if (!card.success) {
        return NextResponse.json(
          {
            error:
              card.error.issues[0]?.message || "Enter valid card details",
            code: "INVALID_PAYMENT_DETAILS",
          },
          { status: 400 }
        );
      }
      cardNumber = card.data.number;
    }

    const result = await placeOrder(
      { ...checkout, paymentMethod },
      user.id,
      idempotencyKey,
      {
        upiId:
          paymentMethod === "UPI" && typeof body.upiId === "string"
            ? body.upiId
            : undefined,
        cardNumber,
      }
    );

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
          ...(error.orderId ? { orderId: error.orderId } : {}),
        },
        { status: error.status }
      );
    }
    console.error("checkout error", error);
    return NextResponse.json(
      { error: "Could not place order. Please try again.", code: "CHECKOUT_FAILED" },
      { status: 500 }
    );
  }
}
