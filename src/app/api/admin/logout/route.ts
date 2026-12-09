import { NextRequest, NextResponse } from "next/server";
import { checkSameOrigin, getClearSessionCookieConfig } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!checkSameOrigin(request)) {
    return NextResponse.json(
      { ok: false, message: "Invalid request origin." },
      { status: 403 }
    );
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(getClearSessionCookieConfig());
  return res;
}
