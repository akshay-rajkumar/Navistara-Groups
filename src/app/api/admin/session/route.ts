import { NextResponse } from "next/server";
import { getAdminSession, isAdminAuthConfigured } from "@/lib/admin-auth";
import { isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  return NextResponse.json(
    {
      authenticated: Boolean(session),
      email: session?.email ?? null,
      user: session
        ? {
            userId: session.userId,
            email: session.email,
            fullName: session.fullName,
            role: session.role,
            permissions: session.permissions,
          }
        : null,
      authConfigured: isAdminAuthConfigured(),
      dbConfigured: isDatabaseConfigured(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
