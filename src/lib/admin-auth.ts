import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  ROLE_DEFAULT_PERMISSIONS,
  type AdminPermission,
  type AdminRole,
} from "@/lib/cms-types";
import {
  findAdminUserByEmail,
  recordUserLogin,
  verifyPasswordHash,
} from "@/lib/cms-store";
import { getDbPool, isDatabaseConfigured } from "@/lib/db";

const COOKIE_NAME = "navistara_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export interface SessionPayload {
  userId: string;
  email: string;
  fullName: string;
  role: AdminRole;
  permissions: AdminPermission[];
  exp: number;
}

function makeRateBucketKey(bucket: string, ip: string): string {
  const hashedIp = crypto
    .createHash("sha256")
    .update(ip)
    .digest("hex")
    .slice(0, 24);
  return `${bucket}:${hashedIp}`;
}

// Persistent PostgreSQL-backed rate limiter with in-memory fallback
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

export async function checkLoginRateLimit(ip: string): Promise<{
  allowed: boolean;
  retryAfterSeconds?: number;
}> {
  if (isDatabaseConfigured()) {
    try {
      const pool = await getDbPool();
      const key = makeRateBucketKey("login", ip);
      const res = await pool.query(
        `SELECT count, GREATEST(1, CEIL(EXTRACT(EPOCH FROM (reset_at - NOW()))))::int AS retry_secs
         FROM rate_limits WHERE bucket_key = $1 AND reset_at > NOW()`,
        [key]
      );
      if (res.rows[0] && Number(res.rows[0].count) >= MAX_ATTEMPTS) {
        return {
          allowed: false,
          retryAfterSeconds: Number(res.rows[0].retry_secs ?? 60),
        };
      }
      return { allowed: true };
    } catch {
      // fall through to in-memory
    }
  }

  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    return { allowed: true };
  }
  if (entry.count >= MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000),
    };
  }
  return { allowed: true };
}

export async function recordFailedLogin(ip: string): Promise<void> {
  if (isDatabaseConfigured()) {
    try {
      const pool = await getDbPool();
      const key = makeRateBucketKey("login", ip);
      await pool.query(
        `
        INSERT INTO rate_limits (bucket_key, count, reset_at)
        VALUES ($1, 1, NOW() + INTERVAL '15 minutes')
        ON CONFLICT (bucket_key) DO UPDATE SET
          count = CASE WHEN rate_limits.reset_at <= NOW() THEN 1 ELSE rate_limits.count + 1 END,
          reset_at = CASE WHEN rate_limits.reset_at <= NOW() THEN NOW() + INTERVAL '15 minutes' ELSE rate_limits.reset_at END
        `,
        [key]
      );
      return;
    } catch {
      // fall through to in-memory
    }
  }

  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export async function clearFailedLogins(ip: string): Promise<void> {
  loginAttempts.delete(ip);
  if (isDatabaseConfigured()) {
    try {
      const pool = await getDbPool();
      await pool.query(`DELETE FROM rate_limits WHERE bucket_key = $1`, [
        makeRateBucketKey("login", ip),
      ]);
    } catch {
      // ignore transient error
    }
  }
}

function getSessionSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  const fallbackSource =
    process.env.ADMIN_PASSWORD_HASH ||
    process.env.ADMIN_PASSWORD ||
    "navistara-unconfigured";
  return crypto.createHash("sha256").update(fallbackSource).digest("hex");
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isAdminAuthConfigured(): boolean {
  const email = process.env.ADMIN_EMAIL?.trim();
  const hasHash = Boolean(process.env.ADMIN_PASSWORD_HASH?.includes(":"));
  const hasPlain = Boolean(process.env.ADMIN_PASSWORD?.trim());
  return Boolean(email && (hasHash || hasPlain));
}

function verifyEnvSuperAdmin(emailInput: string, passwordInput: string): boolean {
  const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!configuredEmail) return false;

  const normalizedInputEmail = emailInput.trim().toLowerCase();
  if (!safeEqualString(normalizedInputEmail, configuredEmail)) {
    return false;
  }

  const hashEnv = process.env.ADMIN_PASSWORD_HASH?.trim();
  if (hashEnv && hashEnv.includes(":")) {
    return verifyPasswordHash(passwordInput, hashEnv);
  }

  const plainEnv = process.env.ADMIN_PASSWORD;
  if (plainEnv) {
    return safeEqualString(passwordInput, plainEnv);
  }

  return false;
}

export async function authenticateAdminUser(
  emailInput: string,
  passwordInput: string
): Promise<
  | {
      ok: true;
      user: {
        userId: string;
        email: string;
        fullName: string;
        role: AdminRole;
        permissions: AdminPermission[];
      };
    }
  | { ok: false; reason: string; status: number }
> {
  const email = emailInput.trim().toLowerCase();

  // 1. Env Super Admin check (owner fallback always works unless suspended in DB)
  if (verifyEnvSuperAdmin(email, passwordInput)) {
    const dbRecord = await findAdminUserByEmail(email);
    if (dbRecord?.status === "suspended") {
      return {
        ok: false,
        reason: "This administrator account is currently suspended.",
        status: 403,
      };
    }
    await recordUserLogin(email);
    return {
      ok: true,
      user: {
        userId: dbRecord?.id || "user-super-admin",
        email,
        fullName: dbRecord?.fullName || "Super Administrator",
        role: "super_admin",
        permissions: ROLE_DEFAULT_PERMISSIONS.super_admin,
      },
    };
  }

  // 2. Database RBAC users (Admin, Editor, Viewer, additional Super Admins)
  const dbUser = await findAdminUserByEmail(email);
  if (!dbUser) {
    return {
      ok: false,
      reason: "Invalid admin email or password.",
      status: 401,
    };
  }
  if (dbUser.status === "suspended") {
    return {
      ok: false,
      reason: "This account has been suspended by a Super Admin.",
      status: 403,
    };
  }
  if (!verifyPasswordHash(passwordInput, dbUser.passwordHash)) {
    return {
      ok: false,
      reason: "Invalid admin email or password.",
      status: 401,
    };
  }

  await recordUserLogin(email);
  return {
    ok: true,
    user: {
      userId: dbUser.id,
      email: dbUser.email,
      fullName: dbUser.fullName,
      role: dbUser.role,
      permissions:
        dbUser.role === "super_admin"
          ? ROLE_DEFAULT_PERMISSIONS.super_admin
          : dbUser.permissions,
    },
  };
}

export function verifyAdminCredentials(
  emailInput: string,
  passwordInput: string
): boolean {
  return verifyEnvSuperAdmin(emailInput, passwordInput);
}

export function signSessionToken(user: {
  userId?: string;
  email: string;
  fullName?: string;
  role?: AdminRole;
  permissions?: AdminPermission[];
}): string {
  const role: AdminRole = user.role || "super_admin";
  const payload: SessionPayload = {
    userId: user.userId || "user-super-admin",
    email: user.email.trim().toLowerCase(),
    fullName: user.fullName || "Administrator",
    role,
    permissions:
      role === "super_admin"
        ? ROLE_DEFAULT_PERMISSIONS.super_admin
        : user.permissions ?? ROLE_DEFAULT_PERMISSIONS[role],
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, providedSig] = token.split(".");
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  if (!safeEqualString(providedSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as Partial<SessionPayload>;
    if (
      !parsed.email ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    const role: AdminRole = parsed.role || "super_admin";
    return {
      userId: parsed.userId || "user-super-admin",
      email: parsed.email.trim().toLowerCase(),
      fullName: parsed.fullName || "Administrator",
      role,
      permissions:
        role === "super_admin"
          ? ROLE_DEFAULT_PERMISSIONS.super_admin
          : Array.isArray(parsed.permissions)
          ? parsed.permissions
          : ROLE_DEFAULT_PERMISSIONS[role],
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const parsed = verifySessionToken(token);
  if (!parsed) return null;

  // Enforce live status and role updates from DB when user record exists
  const dbUser = await findAdminUserByEmail(parsed.email);
  if (dbUser) {
    if (dbUser.status === "suspended") return null;
    return {
      ...parsed,
      userId: dbUser.id,
      fullName: dbUser.fullName,
      role: dbUser.role,
      permissions:
        dbUser.role === "super_admin"
          ? ROLE_DEFAULT_PERMISSIONS.super_admin
          : dbUser.permissions,
    };
  }

  // Fallback for env-configured root admin prior to DB seeding
  const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (configuredEmail && safeEqualString(parsed.email, configuredEmail)) {
    return parsed;
  }
  return null;
}

export function hasPermission(
  session: SessionPayload,
  permission: AdminPermission
): boolean {
  if (session.role === "super_admin") return true;
  if (session.role === "viewer") return permission === "view_analytics";
  return session.permissions.includes(permission);
}

export function checkSameOrigin(request: NextRequest): boolean {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return false;
  }
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-CORS same-origin or server calls without Origin
  const host =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return true;
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}

export function getRequestIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    "unknown"
  );
}

const ipRateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkIpRateLimit(
  bucket: string,
  ip: string,
  maxHits: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds?: number } {
  const now = Date.now();
  const key = `${bucket}:${ip}`;
  const entry = ipRateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    if (ipRateBuckets.size > 5000) ipRateBuckets.clear();
    ipRateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }
  if (entry.count >= maxHits) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true };
}

export async function checkPersistentIpRateLimit(
  bucket: string,
  ip: string,
  maxHits: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  if (isDatabaseConfigured()) {
    try {
      const pool = await getDbPool();
      const key = makeRateBucketKey(bucket, ip);
      const secs = Math.max(1, Math.round(windowMs / 1000));
      const res = await pool.query(
        `
        INSERT INTO rate_limits (bucket_key, count, reset_at)
        VALUES ($1, 1, NOW() + ($2::int * INTERVAL '1 second'))
        ON CONFLICT (bucket_key) DO UPDATE SET
          count = CASE WHEN rate_limits.reset_at <= NOW() THEN 1 ELSE rate_limits.count + 1 END,
          reset_at = CASE WHEN rate_limits.reset_at <= NOW() THEN NOW() + ($2::int * INTERVAL '1 second') ELSE rate_limits.reset_at END
        RETURNING count, GREATEST(1, CEIL(EXTRACT(EPOCH FROM (reset_at - NOW()))))::int AS retry_secs
        `,
        [key, secs]
      );
      const row = res.rows[0];
      if (row && Number(row.count) > maxHits) {
        return {
          allowed: false,
          retryAfterSeconds: Number(row.retry_secs ?? 60),
        };
      }
      return { allowed: true };
    } catch {
      // fallback to memory if DB unavailable
    }
  }
  return checkIpRateLimit(bucket, ip, maxHits, windowMs);
}

export async function requireAdminAccess(
  request: NextRequest,
  options: {
    permission?: AdminPermission;
    superAdminOnly?: boolean;
    mutating?: boolean;
  } = {}
): Promise<
  { ok: true; session: SessionPayload } | { ok: false; response: NextResponse }
> {
  if (options.mutating && !checkSameOrigin(request)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, message: "Invalid request origin (CSRF check failed)." },
        { status: 403 }
      ),
    };
  }

  const session = await getAdminSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, message: "Unauthorized. Please sign in." },
        { status: 401 }
      ),
    };
  }

  if (options.superAdminOnly && session.role !== "super_admin") {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          message: "Super Admin privileges are required for this action.",
        },
        { status: 403 }
      ),
    };
  }

  if (options.permission && !hasPermission(session, options.permission)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          message: `Insufficient permissions (${options.permission} required).`,
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, session };
}

export function getSessionCookieConfig(token: string) {
  return {
    name: COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function getClearSessionCookieConfig() {
  return {
    name: COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
}
