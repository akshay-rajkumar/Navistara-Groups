import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/admin-auth";
import {
  getAdminCards,
  isDatabaseConfigured,
  resetCardsToDefaults,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, message: "Unauthorized." },
      { status: 401 }
    );
  }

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
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, message: "Unauthorized." },
      { status: 401 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "DATABASE_URL is not configured. Add your PostgreSQL or Supabase connection string first.",
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
    };
    if (body.action === "reset_defaults") {
      await resetCardsToDefaults(session.email);
      revalidatePath("/");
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
