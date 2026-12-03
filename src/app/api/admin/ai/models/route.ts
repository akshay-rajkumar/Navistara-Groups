import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { listAiGatewayModels } from "@/lib/ai-gateway";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, message: "Unauthorized." },
      { status: 401 }
    );
  }

  const result = await listAiGatewayModels();
  return NextResponse.json(
    { ok: true, ...result },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
