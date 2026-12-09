import { NextRequest, NextResponse } from "next/server";
import { getRequestIp, requireAdminAccess } from "@/lib/admin-auth";
import {
  listAdminUsers,
  upsertAdminUser,
  writeAuditLog,
} from "@/lib/cms-store";
import {
  ROLE_DEFAULT_PERMISSIONS,
  type AdminPermission,
  type AdminRole,
} from "@/lib/cms-types";

export const dynamic = "force-dynamic";

const ALLOWED_ROLES = new Set<AdminRole>([
  "super_admin",
  "admin",
  "editor",
  "viewer",
]);

const CRITICAL_PERMISSIONS = new Set<AdminPermission>([
  "manage_users",
  "manage_settings",
  "view_audit_logs",
]);

export async function GET(request: NextRequest) {
  const auth = await requireAdminAccess(request, {
    permission: "manage_users",
  });
  if (!auth.ok) return auth.response;

  const users = await listAdminUsers();
  return NextResponse.json(
    { ok: true, users },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  // Only Super Admin can manage administrators and critical permissions
  const auth = await requireAdminAccess(request, {
    superAdminOnly: true,
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  let body: {
    id?: string;
    email?: string;
    fullName?: string;
    role?: AdminRole;
    permissions?: AdminPermission[];
    status?: "active" | "suspended";
    password?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const email = (body.email || "").trim().toLowerCase();
  const fullName = (body.fullName || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !fullName) {
    return NextResponse.json(
      { ok: false, message: "Valid email and full name are required." },
      { status: 400 }
    );
  }

  const role: AdminRole = ALLOWED_ROLES.has(body.role as AdminRole)
    ? (body.role as AdminRole)
    : "editor";

  const requestedPermissions = Array.isArray(body.permissions)
    ? body.permissions.filter((p): p is AdminPermission =>
        ROLE_DEFAULT_PERMISSIONS.super_admin.includes(p)
      )
    : ROLE_DEFAULT_PERMISSIONS[role];

  if (
    auth.session.role !== "super_admin" &&
    (role === "super_admin" ||
      role === "admin" ||
      requestedPermissions.some((p) => CRITICAL_PERMISSIONS.has(p)))
  ) {
    return NextResponse.json(
      {
        ok: false,
        message: "Only a Super Admin can assign admin roles or critical permissions.",
      },
      { status: 403 }
    );
  }

  if (body.password) {
    const strong =
      body.password.length >= 8 &&
      /[a-z]/.test(body.password) &&
      /[A-Z]/.test(body.password) &&
      /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(body.password);
    if (!strong) {
      return NextResponse.json(
        {
          ok: false,
          message:
            "Password must be at least 8 characters with uppercase, lowercase, and a number or symbol.",
        },
        { status: 400 }
      );
    }
  }

  if (!body.id && !body.password) {
    return NextResponse.json(
      { ok: false, message: "Password is required when creating a new user." },
      { status: 400 }
    );
  }

  if (
    email === auth.session.email &&
    (body.status === "suspended" || role !== "super_admin")
  ) {
    return NextResponse.json(
      {
        ok: false,
        message: "You cannot suspend or downgrade your own active Super Admin account.",
      },
      { status: 400 }
    );
  }

  try {
    const saved = await upsertAdminUser(
      {
        id: body.id,
        email,
        fullName,
        role,
        permissions: requestedPermissions,
        status: body.status === "suspended" ? "suspended" : "active",
        password: body.password,
      },
      auth.session.email
    );

    await writeAuditLog({
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: body.id ? "user.update" : "user.create",
      entityType: "user",
      entityId: saved.id,
      summary: `${body.id ? "Updated" : "Created"} user "${saved.email}" (${saved.role}, ${saved.status})`,
      ipAddress: getRequestIp(request),
    });

    return NextResponse.json({ ok: true, user: saved });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save user.";
    const isDuplicate = /unique|duplicate/i.test(msg);
    return NextResponse.json(
      {
        ok: false,
        message: isDuplicate
          ? "Another user already uses that email address."
          : msg,
      },
      { status: isDuplicate ? 409 : 400 }
    );
  }
}
