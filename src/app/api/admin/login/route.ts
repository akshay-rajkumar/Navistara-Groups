import { NextRequest, NextResponse } from "next/server";
import {
  checkLoginRateLimit,
  clearFailedLogins,
  getSessionCookieConfig,
  isAdminAuthConfigured,
  recordFailedLogin,
  signSessionToken,
  verifyAdminCredentials,
} from "@/lib/admin-auth";

export async function POST(request: NextRequest) {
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

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";

  const limit = checkLoginRateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        message: `Too many failed attempts. Try again in ${limit.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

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

  if (!email || !password) {
    return NextResponse.json(
      { ok: false, message: "Email and password are required." },
      { status: 400 }
    );
  }

  if (!verifyAdminCredentials(email, password)) {
    recordFailedLogin(ip);
    return NextResponse.json(
      { ok: false, message: "Invalid admin email or password." },
      { status: 401 }
    );
  }

  clearFailedLogins(ip);
  const token = signSessionToken(email);
  const res = NextResponse.json({
    ok: true,
    email: email.toLowerCase(),
  });
  res.cookies.set(getSessionCookieConfig(token));
  return res;
}
