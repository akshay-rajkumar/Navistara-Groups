import { NextRequest, NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/admin-auth";
import { listAuditLogs, listRevisions } from "@/lib/cms-store";
import type { ContentRevision } from "@/lib/cms-types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminAccess(request, {
    permission: "view_audit_logs",
  });
  if (!auth.ok) return auth.response;

  const entityType = request.nextUrl.searchParams.get("entityType") as
    | ContentRevision["entityType"]
    | null;
  const entityId = request.nextUrl.searchParams.get("entityId") || undefined;

  const [logs, revisions] = await Promise.all([
    listAuditLogs(250),
    listRevisions(entityType || undefined, entityId),
  ]);

  return NextResponse.json(
    { ok: true, logs, revisions },
    { headers: { "Cache-Control": "no-store" } }
  );
}
