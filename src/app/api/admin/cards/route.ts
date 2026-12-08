import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getRequestIp, requireAdminAccess } from "@/lib/admin-auth";
import {
  getAdminCards,
  resetCardsToDefaults,
  seedExampleRoles,
} from "@/lib/db";
import { writeAuditLog } from "@/lib/cms-store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminAccess(request);
  if (!auth.ok) return auth.response;

  try {
    const payload = await getAdminCards();
    return NextResponse.json(
      { ok: true, ...payload },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : "Database connection failed.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminAccess(request, {
    permission: "manage_content",
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
    };
    if (body.action === "reset_defaults") {
      if (auth.session.role !== "super_admin" && auth.session.role !== "admin") {
        return NextResponse.json(
          { ok: false, message: "Only Admin or Super Admin can reset defaults." },
          { status: 403 }
        );
      }
      await resetCardsToDefaults(auth.session.email);
      await writeAuditLog({
        actorEmail: auth.session.email,
        actorRole: auth.session.role,
        action: "cards.reset_defaults",
        entityType: "cards",
        summary: "Reset Divisions, Projects, and Roles to defaults",
        ipAddress: getRequestIp(request),
      });
      revalidatePath("/");
      revalidatePath("/roles");
      const payload = await getAdminCards();
      return NextResponse.json({ ok: true, ...payload });
    }
    if (body.action === "seed_example_roles") {
      await seedExampleRoles(auth.session.email);
      await writeAuditLog({
        actorEmail: auth.session.email,
        actorRole: auth.session.role,
        action: "roles.seed_examples",
        entityType: "role",
        summary: "Loaded example company roles",
        ipAddress: getRequestIp(request),
      });
      revalidatePath("/");
      revalidatePath("/roles");
      const payload = await getAdminCards();
      return NextResponse.json({ ok: true, ...payload });
    }
    return NextResponse.json(
      { ok: false, message: "Unsupported action." },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error ? err.message : "Failed to reset cards.",
      },
      { status: 500 }
    );
  }
}
