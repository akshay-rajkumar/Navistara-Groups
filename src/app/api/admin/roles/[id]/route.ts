import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/admin-auth";
import { deleteRole } from "@/lib/db";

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
