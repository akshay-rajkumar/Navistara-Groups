import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getRequestIp, requireAdminAccess } from "@/lib/admin-auth";
import { deleteProject } from "@/lib/db";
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
      { ok: false, message: "Project ID is required." },
      { status: 400 }
    );
  }

  try {
    const deleted = await deleteProject(id);
    if (!deleted) {
      return NextResponse.json(
        { ok: false, message: "Project card not found." },
        { status: 404 }
      );
    }
    await writeAuditLog({
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "project.delete",
      entityType: "project",
      entityId: id,
      summary: `Deleted project ${id}`,
      ipAddress: getRequestIp(request),
    });
    revalidatePath("/");
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error ? err.message : "Failed to delete project card.",
      },
      { status: 500 }
    );
  }
}
