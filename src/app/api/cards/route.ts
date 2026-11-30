import { NextResponse } from "next/server";
import { getPublicCards } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const payload = await getPublicCards();
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
