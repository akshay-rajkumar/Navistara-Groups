import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getRequestIp, requireAdminAccess } from "@/lib/admin-auth";
import { deleteRole } from "@/lib/db";
import { writeAuditLog } from "@/lib/cms-store";

export const dynamic = "force-dynamic";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAccess(request, {
    permission: "manage_content",
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json(
      { ok: false, message: "Role ID is required." },
      { status: 400 }
    );
  }

  try {
    const deleted = await deleteRole(id);
    if (!deleted) {
      return NextResponse.json(
        { ok: false, message: "Role card not found." },
        { status: 404 }
      );
    }
    await writeAuditLog({
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "role.delete",
      entityType: "role",
      entityId: id,
      summary: `Deleted company role ${id}`,
      ipAddress: getRequestIp(request),
    });
    revalidatePath("/");
    revalidatePath("/roles");
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error ? err.message : "Failed to delete company role.",
      },
      { status: 500 }
    );
  }
}
