import { NextResponse } from "next/server";

export function getClientIp(req: Request) {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

export function rejectCrossSiteRequest(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return null;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  const host = req.headers.get("host");
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL;
  let configuredHost: string | null = null;
  if (configuredUrl) {
    try {
      configuredHost = new URL(configuredUrl).host;
    } catch {
      configuredHost = null;
    }
  }

  if (originHost !== host && originHost !== configuredHost) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  return null;
}
