import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getRequestIp, requireAdminAccess } from "@/lib/admin-auth";
import {
  permanentDeletePage,
  setPageDeletedState,
  writeAuditLog,
} from "@/lib/cms-store";

export const dynamic = "force-dynamic";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const permanent = request.nextUrl.searchParams.get("permanent") === "1";
  const auth = await requireAdminAccess(request, {
    permission: "manage_pages",
    superAdminOnly: permanent,
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json(
      { ok: false, message: "Page ID is required." },
      { status: 400 }
    );
  }

  const ok = permanent
    ? await permanentDeletePage(id)
    : await setPageDeletedState(id, true, auth.session.email);

  if (!ok) {
    return NextResponse.json(
      {
        ok: false,
        message: "Page not found or system pages cannot be deleted.",
      },
      { status: 400 }
    );
  }

  await writeAuditLog({
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: permanent ? "page.permanent_delete" : "page.soft_delete",
    entityType: "page",
    entityId: id,
    summary: `${permanent ? "Permanently deleted" : "Moved to trash"} page ${id}`,
    ipAddress: getRequestIp(request),
  });

  revalidatePath("/");
  revalidatePath("/sitemap.xml");
  return NextResponse.json({ ok: true, id });
}
