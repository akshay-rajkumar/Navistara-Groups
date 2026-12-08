import { NextRequest, NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/admin-auth";
import { listInquiries } from "@/lib/db";
import { getMailConfigSummary } from "@/lib/mail";
import { sealAdminInquiriesQuery } from "@/lib/realtime";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminAccess(request, {
    permission: "manage_inquiries",
  });
  if (!auth.ok) return auth.response;

  try {
    const [inquiries, sealedInquiriesQuery] = await Promise.all([
      listInquiries(),
      sealAdminInquiriesQuery().catch(() => null),
    ]);

    return NextResponse.json(
      {
        ok: true,
        inquiries,
        mailConfig: getMailConfigSummary(),
        sealedInquiriesQuery,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    console.error("[admin/inquiries] Failed to load inquiries:", err);
    return NextResponse.json(
      { ok: false, message: "Failed to load inquiries." },
      { status: 500 }
    );
  }
}
