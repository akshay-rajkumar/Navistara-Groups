import { NextResponse } from "next/server";
import { getPublicSyncVersion } from "@/lib/public-site";

export const dynamic = "force-dynamic";

export async function GET() {
  const version = await getPublicSyncVersion();
  return NextResponse.json(
    { ok: true, version },
    { headers: { "Cache-Control": "no-store" } }
  );
}
