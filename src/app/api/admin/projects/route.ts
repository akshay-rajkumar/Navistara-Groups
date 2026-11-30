import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/admin-auth";
import {
  isDatabaseConfigured,
  upsertProject,
  type ManagedProject,
} from "@/lib/db";
import type { ProjectStatus } from "@/config/company";

const ALLOWED_STATUSES = new Set<ProjectStatus>([
  "Concept",
  "In Development",
  "Launched",
]);

function slugifyId(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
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
          "DATABASE_URL is not configured. Configure PostgreSQL / Supabase to persist admin edits.",
      },
      { status: 503 }
    );
  }

  let body: Partial<ManagedProject>;
  try {
    body = (await request.json()) as Partial<ManagedProject>;
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const title = (body.title || "").trim();
  const subtitle = (body.subtitle || "").trim();
  const division = (body.division || "").trim();
  const summary = (body.summary || "").trim();
  const timelineLabel = (body.timelineLabel || "").trim();
  const id = slugifyId(body.id || title);

  if (!id || !title || !subtitle || !division || !summary) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "Title, Subtitle, Division, and Summary are required for a project card.",
      },
      { status: 400 }
    );
  }

  const status = ALLOWED_STATUSES.has(body.status as ProjectStatus)
    ? (body.status as ProjectStatus)
    : "Concept";

  const objectives = (Array.isArray(body.objectives) ? body.objectives : [])
    .map((o) => String(o).trim())
    .filter(Boolean);

  try {
    const saved = await upsertProject(
      {
        id,
        title,
        subtitle,
        status,
        division,
        summary,
        objectives,
        timelineLabel: timelineLabel || "Planning Phase",
        sortOrder: Number.isFinite(Number(body.sortOrder))
          ? Number(body.sortOrder)
          : 1,
        isPublished: body.isPublished !== false,
      },
      session.email
    );
    revalidatePath("/");
    return NextResponse.json({ ok: true, project: saved });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error ? err.message : "Failed to save project card.",
      },
      { status: 500 }
    );
  }
}
