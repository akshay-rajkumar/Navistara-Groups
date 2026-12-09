import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getRequestIp, requireAdminAccess } from "@/lib/admin-auth";
import {
  permanentDeleteSection,
  setSectionDeletedState,
  writeAuditLog,
} from "@/lib/cms-store";

export const dynamic = "force-dynamic";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const permanent = request.nextUrl.searchParams.get("permanent") === "1";
  const auth = await requireAdminAccess(request, {
    permission: "manage_content",
    superAdminOnly: permanent,
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json(
      { ok: false, message: "Section ID is required." },
      { status: 400 }
    );
  }

  const ok = permanent
    ? await permanentDeleteSection(id)
    : await setSectionDeletedState(id, true, auth.session.email);

  if (!ok) {
    return NextResponse.json(
      { ok: false, message: "Section not found." },
      { status: 404 }
    );
  }

  await writeAuditLog({
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: permanent ? "section.permanent_delete" : "section.soft_delete",
    entityType: "section",
    entityId: id,
    summary: `${permanent ? "Permanently deleted" : "Moved to trash"} section ${id}`,
    ipAddress: getRequestIp(request),
  });

  revalidatePath("/");
  return NextResponse.json({ ok: true, id });
}
