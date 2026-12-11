import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { loginSchema } from "@/lib/validation";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { rejectCrossSiteRequest } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const crossSite = rejectCrossSiteRequest(req);
  if (crossSite) return crossSite;
  const ipLimited = enforceRateLimit(req, "login-ip", 20, 60_000);
  if (ipLimited) return ipLimited;

  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const accountLimited = enforceRateLimit(
      req,
      "login-account",
      20,
      15 * 60_000,
      email.toLowerCase()
    );
    if (accountLimited) return accountLimited;

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    await createSession({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
      },
    });
  } catch (error) {
    console.error("login error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
