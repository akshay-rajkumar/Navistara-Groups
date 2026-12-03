import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { listInquiries } from "@/lib/db";
import { getMailConfigSummary } from "@/lib/mail";
import { sealAdminInquiriesQuery } from "@/lib/realtime";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, message: "Unauthorized." },
      { status: 401 }
    );
  }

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
