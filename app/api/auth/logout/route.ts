import { NextResponse } from "next/server";
import { deleteSession } from "@/lib/auth";
import { rejectCrossSiteRequest } from "@/lib/http";

export async function POST(req: Request) {
  const crossSite = rejectCrossSiteRequest(req);
  if (crossSite) return crossSite;
  await deleteSession();
  return NextResponse.json({ success: true });
}
