import { NextRequest, NextResponse } from "next/server";
import { getRequestIp, requireAdminAccess } from "@/lib/admin-auth";
import {
  deleteAdminUser,
  listAdminUsers,
  upsertAdminUser,
  writeAuditLog,
} from "@/lib/cms-store";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAccess(request, {
    superAdminOnly: true,
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const users = await listAdminUsers();
  const target = users.find((u) => u.id === id);
  if (!target) {
    return NextResponse.json(
      { ok: false, message: "User not found." },
      { status: 404 }
    );
  }

  let body: { status?: "active" | "suspended" };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (target.email === auth.session.email && body.status === "suspended") {
    return NextResponse.json(
      { ok: false, message: "You cannot suspend your own account." },
      { status: 400 }
    );
  }

  const updated = await upsertAdminUser(
    {
      id: target.id,
      email: target.email,
      fullName: target.fullName,
      role: target.role,
      permissions: target.permissions,
      status: body.status === "suspended" ? "suspended" : "active",
    },
    auth.session.email
  );

  await writeAuditLog({
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "user.status_change",
    entityType: "user",
    entityId: id,
    summary: `Set account "${target.email}" status to ${updated.status}`,
    ipAddress: getRequestIp(request),
  });

  return NextResponse.json({ ok: true, user: updated });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAccess(request, {
    superAdminOnly: true,
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const users = await listAdminUsers();
  const target = users.find((u) => u.id === id);
  if (!target) {
    return NextResponse.json(
      { ok: false, message: "User not found." },
      { status: 404 }
    );
  }
  if (target.email === auth.session.email) {
    return NextResponse.json(
      { ok: false, message: "You cannot delete your own active account." },
      { status: 400 }
    );
  }

  await deleteAdminUser(id);
  await writeAuditLog({
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "user.delete",
    entityType: "user",
    entityId: id,
    summary: `Deleted user "${target.email}"`,
    ipAddress: getRequestIp(request),
  });

  return NextResponse.json({ ok: true, id });
}
