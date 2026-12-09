import { NextRequest, NextResponse } from "next/server";
import { getRequestIp, requireAdminAccess } from "@/lib/admin-auth";
import {
  deleteInquiry,
  updateInquiryStatus,
  type InquiryStatus,
} from "@/lib/db";
import { writeAuditLog } from "@/lib/cms-store";

const ALLOWED_STATUSES = new Set<InquiryStatus>(["unread", "read", "replied"]);

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAccess(request, {
    permission: "manage_inquiries",
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: { status?: string };
  try {
    body = (await request.json()) as { status?: string };
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const status = body.status as InquiryStatus;
  if (!ALLOWED_STATUSES.has(status)) {
    return NextResponse.json(
      { ok: false, message: "Invalid status." },
      { status: 400 }
    );
  }

  const updated = await updateInquiryStatus(id, status);
  if (!updated) {
    return NextResponse.json(
      { ok: false, message: "Inquiry not found." },
      { status: 404 }
    );
  }

  await writeAuditLog({
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "inquiry.status",
    entityType: "inquiry",
    entityId: id,
    summary: `Marked inquiry ${id} as ${status}`,
    ipAddress: getRequestIp(request),
  });
  return NextResponse.json({ ok: true, inquiry: updated });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAccess(request, {
    permission: "manage_inquiries",
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const removed = await deleteInquiry(id);
  if (!removed) {
    return NextResponse.json(
      { ok: false, message: "Inquiry not found." },
      { status: 404 }
    );
  }

  await writeAuditLog({
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "inquiry.delete",
    entityType: "inquiry",
    entityId: id,
    summary: `Deleted inquiry ${id}`,
    ipAddress: getRequestIp(request),
  });
  return NextResponse.json({ ok: true });
}
