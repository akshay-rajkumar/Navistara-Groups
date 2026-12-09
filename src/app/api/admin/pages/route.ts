import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import {
  getRequestIp,
  hasPermission,
  requireAdminAccess,
} from "@/lib/admin-auth";
import {
  getRevisionById,
  listPages,
  sanitizeSafeUrl,
  setPageDeletedState,
  upsertPage,
  writeAuditLog,
} from "@/lib/cms-store";
import type { SitePage } from "@/lib/cms-types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminAccess(request);
  if (!auth.ok) return auth.response;

  const includeDeleted =
    request.nextUrl.searchParams.get("includeDeleted") === "1";
  const pages = await listPages({ includeDeleted });
  return NextResponse.json(
    { ok: true, pages },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  let body: Partial<SitePage> & { mode?: "publish" | "draft" | "schedule" };
  try {
    body = await request.json();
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
    permission: mode === "draft" ? "manage_pages" : "publish_content",
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  const title = (body.title || "").trim();
  const slug = (body.slug || "").trim();
  if (!title || !slug) {
    return NextResponse.json(
      { ok: false, message: "Page title and URL slug are required." },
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

  const ogImage = body.ogImage
    ? sanitizeSafeUrl(body.ogImage, { allowDataImage: true })
    : null;
  const canonicalUrl = body.canonicalUrl
    ? sanitizeSafeUrl(body.canonicalUrl)
    : null;
  const sanitizedBlocks = Array.isArray(body.blocks)
    ? body.blocks.map((blk) => ({
        ...blk,
        imageUrl: blk.imageUrl
          ? sanitizeSafeUrl(blk.imageUrl, { allowDataImage: true }) || null
          : null,
        videoUrl: blk.videoUrl
          ? sanitizeSafeUrl(blk.videoUrl) || null
          : null,
        buttonHref: blk.buttonHref
          ? sanitizeSafeUrl(blk.buttonHref, { allowHash: true }) || undefined
          : undefined,
        cards: Array.isArray(blk.cards)
          ? blk.cards.map((c) => ({
              ...c,
              imageUrl: c.imageUrl
                ? sanitizeSafeUrl(c.imageUrl, { allowDataImage: true }) || null
                : null,
              href: c.href ? sanitizeSafeUrl(c.href, { allowHash: true }) || undefined : undefined,
            }))
          : blk.cards,
      }))
    : undefined;

  try {
    const saved = await upsertPage(
      {
        ...body,
        title,
        slug,
        ogImage,
        canonicalUrl,
        ...(sanitizedBlocks ? { blocks: sanitizedBlocks } : {}),
      },
      auth.session.email,
      mode
    );

    await writeAuditLog({
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: `page.${mode}`,
      entityType: "page",
      entityId: saved.id,
      summary: `${mode === "draft" ? "Saved draft" : "Published"} page "${saved.title}" (${saved.slug})`,
      ipAddress: getRequestIp(request),
    });

    revalidatePath("/");
    revalidatePath(saved.slug);
    revalidatePath("/sitemap.xml");
    return NextResponse.json({ ok: true, page: saved });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message: err instanceof Error ? err.message : "Failed to save page.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminAccess(request, {
    permission: "manage_pages",
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  let body: {
    action?: "restore" | "restore_revision";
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

  if (body.action === "restore" && body.id) {
    const restored = await setPageDeletedState(
      body.id,
      false,
      auth.session.email
    );
    if (!restored) {
      return NextResponse.json(
        { ok: false, message: "Page not found." },
        { status: 404 }
      );
    }
    await writeAuditLog({
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "page.restore",
      entityType: "page",
      entityId: body.id,
      summary: `Restored page ${body.id} from trash`,
      ipAddress: getRequestIp(request),
    });
    revalidatePath("/");
    revalidatePath("/sitemap.xml");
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
    if (!rev || rev.entityType !== "page") {
      return NextResponse.json(
        { ok: false, message: "Page revision not found." },
        { status: 404 }
      );
    }
    const snap = rev.snapshot as Partial<SitePage>;
    if (!snap.slug || !snap.title) {
      return NextResponse.json(
        { ok: false, message: "Revision snapshot incomplete." },
        { status: 400 }
      );
    }
    const restored = await upsertPage(
      { ...snap, slug: snap.slug, title: snap.title },
      auth.session.email,
      "publish"
    );
    await writeAuditLog({
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "page.restore_revision",
      entityType: "page",
      entityId: restored.id,
      summary: `Restored revision ${rev.id} for page "${restored.title}"`,
      ipAddress: getRequestIp(request),
    });
    revalidatePath(restored.slug);
    return NextResponse.json({ ok: true, page: restored });
  }

  return NextResponse.json(
    { ok: false, message: "Unsupported page action." },
    { status: 400 }
  );
}
