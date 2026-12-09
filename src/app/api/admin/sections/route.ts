import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import {
  getRequestIp,
  hasPermission,
  requireAdminAccess,
} from "@/lib/admin-auth";
import {
  getRevisionById,
  listSections,
  reorderSections,
  sanitizeSafeUrl,
  setSectionDeletedState,
  upsertSection,
  writeAuditLog,
} from "@/lib/cms-store";
import type { SectionContent, SectionType, SiteSection } from "@/lib/cms-types";

export const dynamic = "force-dynamic";

const ALLOWED_SECTION_TYPES = new Set<SectionType>([
  "builtin",
  "banner",
  "slider",
  "cards",
  "rich_text",
  "cta",
  "media",
]);

function slugifyKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminAccess(request);
  if (!auth.ok) return auth.response;

  const includeDeleted =
    request.nextUrl.searchParams.get("includeDeleted") === "1";
  const pageSlug = request.nextUrl.searchParams.get("pageSlug") || undefined;

  const sections = await listSections({ includeDeleted, pageSlug });
  return NextResponse.json(
    { ok: true, sections },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  let body: Partial<SiteSection> & { mode?: "publish" | "draft" | "schedule" };
  try {
    body = (await request.json()) as Partial<SiteSection> & {
      mode?: "publish" | "draft" | "schedule";
    };
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const mode =
    body.mode ||
    (body.status === "draft"
      ? "draft"
      : body.status === "scheduled"
      ? "schedule"
      : "publish");
  const auth = await requireAdminAccess(request, {
    permission: mode === "draft" ? "manage_content" : "publish_content",
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  const title = (body.title || "").trim();
  const sectionKey = slugifyKey(body.sectionKey || title);
  if (!title || !sectionKey) {
    return NextResponse.json(
      { ok: false, message: "Section title and key are required." },
      { status: 400 }
    );
  }

  if (mode === "schedule") {
    const rawSched =
      typeof body.scheduledFor === "string" ? body.scheduledFor.trim() : "";
    const parsedTime = rawSched ? Date.parse(rawSched) : NaN;
    if (!rawSched || !Number.isFinite(parsedTime) || parsedTime <= Date.now()) {
      return NextResponse.json(
        {
          ok: false,
          message:
            "A valid future scheduledFor date/time is required when scheduling.",
        },
        { status: 400 }
      );
    }
  }

  const sectionType = ALLOWED_SECTION_TYPES.has(body.sectionType as SectionType)
    ? (body.sectionType as SectionType)
    : "rich_text";

  const rawContent = (body.content as SectionContent) || {};
  const sanitizedContent: SectionContent = {
    ...rawContent,
    imageUrl: rawContent.imageUrl
      ? sanitizeSafeUrl(rawContent.imageUrl, { allowDataImage: true }) || undefined
      : undefined,
    videoUrl: rawContent.videoUrl
      ? sanitizeSafeUrl(rawContent.videoUrl) || undefined
      : undefined,
    founder: rawContent.founder
      ? {
          ...rawContent.founder,
          portraitPath: rawContent.founder.portraitPath
            ? sanitizeSafeUrl(rawContent.founder.portraitPath, { allowDataImage: true })
            : null,
        }
      : undefined,
    registration: rawContent.registration
      ? {
          ...rawContent.registration,
          verificationPortalUrl:
            sanitizeSafeUrl(rawContent.registration.verificationPortalUrl) ||
            "https://udyamregistration.gov.in/Udyam_Verify.aspx",
        }
      : undefined,
    buttons: Array.isArray(rawContent.buttons)
      ? rawContent.buttons.map((b) => ({
          ...b,
          href: sanitizeSafeUrl(b.href, { allowHash: true }) || "#",
        }))
      : rawContent.buttons,
    cards: Array.isArray(rawContent.cards)
      ? rawContent.cards.map((c) => ({
          ...c,
          imageUrl: c.imageUrl
            ? sanitizeSafeUrl(c.imageUrl, { allowDataImage: true }) || undefined
            : undefined,
          href: c.href ? sanitizeSafeUrl(c.href, { allowHash: true }) || undefined : undefined,
        }))
      : rawContent.cards,
    slides: Array.isArray(rawContent.slides)
      ? rawContent.slides.map((s) => ({
          ...s,
          imageUrl: s.imageUrl
            ? sanitizeSafeUrl(s.imageUrl, { allowDataImage: true }) || undefined
            : undefined,
          href: s.href ? sanitizeSafeUrl(s.href, { allowHash: true }) || undefined : undefined,
        }))
      : rawContent.slides,
  };

  try {
    const saved = await upsertSection(
      {
        id: body.id,
        pageSlug: body.pageSlug || "/",
        sectionKey,
        sectionType,
        title,
        content: sanitizedContent,
        scheduledFor: body.scheduledFor ?? null,
        isEnabled: body.isEnabled ?? true,
        sortOrder: body.sortOrder,
      },
      auth.session.email,
      mode
    );

    await writeAuditLog({
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: `section.${mode}`,
      entityType: "section",
      entityId: saved.id,
      summary: `${mode === "draft" ? "Saved draft" : "Published"} section "${saved.title}"`,
      ipAddress: getRequestIp(request),
    });

    revalidatePath("/");
    return NextResponse.json({ ok: true, section: saved });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message: err instanceof Error ? err.message : "Failed to save section.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminAccess(request, {
    permission: "manage_content",
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  let body: {
    action?: "reorder" | "restore" | "restore_revision";
    orderedIds?: string[];
    id?: string;
    revisionId?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (body.action === "reorder" && Array.isArray(body.orderedIds)) {
    await reorderSections(body.orderedIds, auth.session.email);
    await writeAuditLog({
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "section.reorder",
      entityType: "section",
      summary: `Reordered ${body.orderedIds.length} website sections`,
      ipAddress: getRequestIp(request),
    });
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  }

  if (body.action === "restore" && body.id) {
    const restored = await setSectionDeletedState(
      body.id,
      false,
      auth.session.email
    );
    if (!restored) {
      return NextResponse.json(
        { ok: false, message: "Section not found." },
        { status: 404 }
      );
    }
    await writeAuditLog({
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "section.restore",
      entityType: "section",
      entityId: body.id,
      summary: `Restored section ${body.id} from trash`,
      ipAddress: getRequestIp(request),
    });
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  }

  if (body.action === "restore_revision" && body.revisionId) {
    if (!hasPermission(auth.session, "publish_content")) {
      return NextResponse.json(
        {
          ok: false,
          message: "Publish permission is required to restore and publish revisions.",
        },
        { status: 403 }
      );
    }
    const rev = await getRevisionById(body.revisionId);
    if (!rev || rev.entityType !== "section") {
      return NextResponse.json(
        { ok: false, message: "Section revision not found." },
        { status: 404 }
      );
    }
    const snap = rev.snapshot as Partial<SiteSection>;
    if (!snap.sectionKey || !snap.title) {
      return NextResponse.json(
        { ok: false, message: "Revision snapshot is incomplete." },
        { status: 400 }
      );
    }
    const restored = await upsertSection(
      {
        id: snap.id,
        pageSlug: snap.pageSlug || "/",
        sectionKey: snap.sectionKey,
        sectionType: snap.sectionType || "rich_text",
        title: snap.title,
        content: snap.content || {},
        isEnabled: snap.isEnabled ?? true,
        sortOrder: snap.sortOrder,
      },
      auth.session.email,
      "publish"
    );
    await writeAuditLog({
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "section.restore_revision",
      entityType: "section",
      entityId: restored.id,
      summary: `Restored revision ${rev.id} for section "${restored.title}"`,
      ipAddress: getRequestIp(request),
    });
    revalidatePath("/");
    return NextResponse.json({ ok: true, section: restored });
  }

  return NextResponse.json(
    { ok: false, message: "Unsupported section action." },
    { status: 400 }
  );
}
