import { NextRequest, NextResponse } from "next/server";
import {
  authenticateAdminUser,
  checkLoginRateLimit,
  checkSameOrigin,
  clearFailedLogins,
  getRequestIp,
  getSessionCookieConfig,
  isAdminAuthConfigured,
  recordFailedLogin,
  signSessionToken,
} from "@/lib/admin-auth";
import { writeAuditLog } from "@/lib/cms-store";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!checkSameOrigin(request)) {
    return NextResponse.json(
      { ok: false, message: "Invalid request origin." },
      { status: 403 }
    );
  }

  if (!isAdminAuthConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "Admin authentication is not configured on this server (missing ADMIN_EMAIL / ADMIN_PASSWORD_HASH).",
      },
      { status: 503 }
    );
  }

  const ip = getRequestIp(request);

  let body: { email?: string; password?: string };
  try {
    body = (await request.json()) as { email?: string; password?: string };
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const email = (body.email || "").trim();
  const password = body.password || "";

  const limit = await checkLoginRateLimit(ip, email);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        message: `Too many failed attempts. Try again in ${limit.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  if (!email || !password) {
    return NextResponse.json(
      { ok: false, message: "Email and password are required." },
      { status: 400 }
    );
  }

  const auth = await authenticateAdminUser(email, password);
  if (!auth.ok) {
    await recordFailedLogin(ip, email);
    await writeAuditLog({
      actorEmail: email.toLowerCase(),
      actorRole: "viewer",
      action: "auth.login_failed",
      entityType: "session",
      summary: `Failed admin login attempt for ${email.toLowerCase()}`,
      ipAddress: ip,
    });
    return NextResponse.json(
      { ok: false, message: auth.reason },
      { status: auth.status }
    );
  }

  await clearFailedLogins(ip, email);
  const token = signSessionToken(auth.user);
  await writeAuditLog({
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "auth.login",
    entityType: "session",
    entityId: auth.user.userId,
    summary: `Signed into Admin Console as ${auth.user.role}`,
    ipAddress: ip,
  });

  const res = NextResponse.json({
    ok: true,
    email: auth.user.email,
    user: auth.user,
  });
  res.cookies.set(getSessionCookieConfig(token));
  return res;
}
