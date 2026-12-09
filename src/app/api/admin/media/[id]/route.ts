import { NextRequest, NextResponse } from "next/server";
import { getRequestIp, requireAdminAccess } from "@/lib/admin-auth";
import {
  permanentDeleteMediaAsset,
  setMediaDeletedState,
  writeAuditLog,
} from "@/lib/cms-store";

export const dynamic = "force-dynamic";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const permanent = request.nextUrl.searchParams.get("permanent") === "1";
  const auth = await requireAdminAccess(request, {
    permission: "manage_media",
    superAdminOnly: permanent,
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const ok = permanent
    ? await permanentDeleteMediaAsset(id)
    : await setMediaDeletedState(id, true);

  if (!ok) {
    return NextResponse.json(
      { ok: false, message: "Media asset not found." },
      { status: 404 }
    );
  }

  await writeAuditLog({
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: permanent ? "media.permanent_delete" : "media.soft_delete",
    entityType: "media",
    entityId: id,
    summary: `${permanent ? "Permanently deleted" : "Moved to trash"} media asset ${id}`,
    ipAddress: getRequestIp(request),
  });

  return NextResponse.json({ ok: true, id });
}
