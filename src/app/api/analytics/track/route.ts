import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { recordAnalyticsEvent } from "@/lib/cms-store";

export async function POST(request: NextRequest) {
  let body: { path?: string; referrer?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const rawPath = (body.path || "/").trim();
  const path = rawPath.startsWith("/") ? rawPath.slice(0, 200) : "/";
  if (path.startsWith("/admin") || path.startsWith("/api")) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const ua = (request.headers.get("user-agent") || "").toLowerCase();
  const userAgentType: "desktop" | "mobile" | "tablet" =
    /ipad|tablet|playbook|silk/.test(ua)
      ? "tablet"
      : /mobi|android|iphone|ipod/.test(ua)
      ? "mobile"
      : "desktop";

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const sessionHash = crypto
    .createHash("sha256")
    .update(`${day}:${ip}:${ua.slice(0, 60)}`)
    .digest("hex")
    .slice(0, 24);

  await recordAnalyticsEvent({
    path,
    referrer: (body.referrer || "").slice(0, 300),
    userAgentType,
    sessionHash,
  });

  return NextResponse.json({ ok: true });
}
