import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getRequestIp, requireAdminAccess } from "@/lib/admin-auth";
import {
  upsertProject,
  type ManagedProject,
} from "@/lib/db";
import { sanitizeSafeUrl, writeAuditLog } from "@/lib/cms-store";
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

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await requireAdminAccess(request, {
    permission: "manage_content",
    mutating: true,
  });
  if (!auth.ok) return auth.response;
  const session = auth.session;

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

  const rawProjectUrl =
    typeof body.projectUrl === "string" ? body.projectUrl.trim() : "";
  let projectUrl: string | null = null;
  if (rawProjectUrl) {
    const safe = sanitizeSafeUrl(rawProjectUrl);
    if (!safe) {
      return NextResponse.json(
        {
          ok: false,
          message:
            "Project Redirect URL must start with / (internal page) or https:// / http://.",
        },
        { status: 400 }
      );
    }
    projectUrl = safe;
  }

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
        projectUrl,
        sortOrder: Number.isFinite(Number(body.sortOrder))
          ? Number(body.sortOrder)
          : 1,
        isPublished: body.isPublished !== false,
      },
      session.email
    );
    await writeAuditLog({
      actorEmail: session.email,
      actorRole: session.role,
      action: "project.upsert",
      entityType: "project",
      entityId: saved.id,
      summary: `Saved project "${saved.title}"`,
      ipAddress: getRequestIp(request),
    });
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
