import { NextRequest, NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/admin-auth";
import { listAiGatewayModels } from "@/lib/ai-gateway";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminAccess(request);
  if (!auth.ok) return auth.response;

  const result = await listAiGatewayModels();
  return NextResponse.json(
    { ok: true, ...result },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
