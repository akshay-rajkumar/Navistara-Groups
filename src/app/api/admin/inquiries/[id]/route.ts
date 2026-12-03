import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import {
  deleteInquiry,
  updateInquiryStatus,
  type InquiryStatus,
} from "@/lib/db";

const ALLOWED_STATUSES = new Set<InquiryStatus>(["unread", "read", "replied"]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, message: "Unauthorized." },
      { status: 401 }
    );
  }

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

  return NextResponse.json({ ok: true, inquiry: updated });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, message: "Unauthorized." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const removed = await deleteInquiry(id);
  if (!removed) {
    return NextResponse.json(
      { ok: false, message: "Inquiry not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true });
}
