import { NextRequest, NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/admin-auth";
import { isRealtimeConfigured } from "@/lib/neon";
import { sealAdminInquiriesQuery } from "@/lib/realtime";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const access = await requireAdminAccess(request, {
    permission: "manage_inquiries",
  });
  if (!access.ok) return access.response;

  if (!isRealtimeConfigured()) {
    return NextResponse.json(
      { ok: false, message: "Neon Realtime is not configured." },
      { status: 503 }
    );
  }

  try {
    const sealed = await sealAdminInquiriesQuery();
    if (!sealed) {
      return NextResponse.json(
        { ok: false, message: "Failed to seal admin inquiries query." },
        { status: 503 }
      );
    }
    return NextResponse.json(sealed, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    console.error("[admin/inquiries/live] Failed to seal query:", err);
    return NextResponse.json(
      { ok: false, message: "Failed to renew inquiries live query." },
      { status: 500 }
    );
  }
}
