import { NextResponse } from "next/server";

function getTrustedHosts(): Set<string> {
  const hosts = new Set<string>();
  const candidates = [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_URL,
    process.env.PRODUCTION_URL,
  ].filter((v): v is string => Boolean(v));
  for (const url of candidates) {
    try {
      const u = new URL(url);
      if (u.hostname) hosts.add(u.hostname);
    } catch {
      // ignore invalid URLs
    }
  }
  return hosts;
}

export function getClientIp(req: Request) {
  // Trusted platform-provided headers only. Do not trust X-Forwarded-For.
  const trusted =
    req.headers.get("x-vercel-forwarded-for") ??
    req.headers.get("cf-connecting-ip");
  if (trusted) {
    const first = trusted.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

export function rejectCrossSiteRequest(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) {
    // Cookie-authenticated state-changing requests must present an Origin
    // to prevent CSRF. Requests without a cookie (e.g. register/login or
    // server-to-server clients) remain allowed.
    if (req.headers.get("cookie")) {
      return NextResponse.json(
        { error: "Origin header is required" },
        { status: 403 }
      );
    }
    return null;
  }

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  const trustedHosts = getTrustedHosts();
  if (!trustedHosts.has(originHost)) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  return null;
}
