import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { checkIpRateLimit, getAdminSession } from "@/lib/admin-auth";
import type { AnalyticsEventType, AnalyticsTrackPayload } from "@/lib/analytics-types";
import {
  getClientIp,
  ingestAnalyticsEvent,
  isLikelyBot,
  resolveVisitorGeo,
} from "@/lib/analytics-store";

const ALLOWED_EVENTS = new Set<AnalyticsEventType>([
  "page_view",
  "heartbeat",
  "session_end",
  "button_click",
  "nav_click",
  "cta_click",
  "outbound_click",
  "form_submit",
  "download",
  "section_view",
  "custom",
]);

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: AnalyticsTrackPayload;
  try {
    body = (await request.json()) as AnalyticsTrackPayload;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const rawPath = (body.path || "/").trim();
  const path = rawPath.startsWith("/") ? rawPath.slice(0, 200) : "/";
  if (
    path.startsWith("/admin") ||
    path.startsWith("/api") ||
    path.includes("previewDraft=1")
  ) {
    return NextResponse.json({ ok: true, skipped: "admin_path" });
  }

  // Exclude logged-in administrators from polluting public website traffic
  const adminSession = await getAdminSession();
  if (adminSession) {
    return NextResponse.json({ ok: true, skipped: "admin_session" });
  }

  const ua = request.headers.get("user-agent") || "";
  if (isLikelyBot(ua)) {
    return NextResponse.json({ ok: true, skipped: "bot" });
  }

  const eventType: AnalyticsEventType = ALLOWED_EVENTS.has(
    body.eventType as AnalyticsEventType
  )
    ? (body.eventType as AnalyticsEventType)
    : "page_view";

  const ip = getClientIp(request);
  const limit = checkIpRateLimit("analytics", ip, 150, 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json({ ok: true, skipped: "rate_limited" }, { status: 429 });
  }

  const day = new Date().toISOString().slice(0, 10);
  const fallbackSessionHash = crypto
    .createHash("sha256")
    .update(`${day}:${ip}:${ua.slice(0, 60)}`)
    .digest("hex")
    .slice(0, 24);

  const geo = await resolveVisitorGeo(request, body.timezone);
  const siteHost = request.headers.get("host") || "";

  const result = await ingestAnalyticsEvent({
    payload: { ...body, eventType, path },
    userAgent: ua,
    siteHost,
    geo,
    fallbackSessionHash,
  });

  return NextResponse.json({ ok: true, ...result });
}
