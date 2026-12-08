import { NextRequest, NextResponse } from "next/server";
import { getRequestIp, requireAdminAccess } from "@/lib/admin-auth";
import {
  isSafeSvgDataUrl,
  listMediaAssets,
  sanitizeSafeUrl,
  setMediaDeletedState,
  upsertMediaAsset,
  writeAuditLog,
} from "@/lib/cms-store";
import type { MediaAsset, MediaFolder } from "@/lib/cms-types";

export const dynamic = "force-dynamic";

const ALLOWED_FOLDERS = new Set<MediaFolder>([
  "images",
  "videos",
  "documents",
  "icons",
  "banners",
  "roles",
  "seo",
]);

const ALLOWED_MIME_PREFIXES = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/avif",
  "image/gif",
  "image/svg+xml",
  "video/mp4",
  "video/webm",
  "application/pdf",
];

const MAX_DATA_URL_BYTES = 6_500_000;

function isValidMediaPayload(mimeType: string, url: string): string | null {
  if (!ALLOWED_MIME_PREFIXES.includes(mimeType.toLowerCase())) {
    return `Unsupported file type (${mimeType}). Allowed: PNG, JPG, WebP, AVIF, GIF, SVG, MP4, WebM, PDF.`;
  }

  if (url.startsWith("data:")) {
    const allowedDataRegex =
      /^data:(image\/(png|jpe?g|webp|avif|gif|svg\+xml)|video\/(mp4|webm)|application\/pdf);base64,[A-Za-z0-9+/=]+$/i;
    if (!allowedDataRegex.test(url)) {
      return "Uploaded file encoding is invalid or mismatched.";
    }
    if (
      url.toLowerCase().startsWith("data:image/svg+xml") &&
      !isSafeSvgDataUrl(url)
    ) {
      return "Uploaded SVG contains disallowed scripts or event handlers.";
    }
    if (url.length > MAX_DATA_URL_BYTES) {
      return "Uploaded file exceeds maximum allowed size (4.5 MB raw / 6.5 MB encoded).";
    }
    return null;
  }

  const safe = sanitizeSafeUrl(url);
  if (!safe) {
    return "Media URL must be a site path (/...) or http(s) URL.";
  }
  return null;
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminAccess(request);
  if (!auth.ok) return auth.response;

  const includeDeleted =
    request.nextUrl.searchParams.get("includeDeleted") === "1";
  const folder = request.nextUrl.searchParams.get("folder") || undefined;
  const query = request.nextUrl.searchParams.get("q") || undefined;

  const raw = await listMediaAssets({ includeDeleted, folder, query });
  const assets = raw.map((item) => ({
    ...item,
    url: item.url.startsWith("data:") ? `/api/media/${item.id}` : item.url,
  }));

  return NextResponse.json(
    { ok: true, assets },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminAccess(request, {
    permission: "manage_media",
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  let body: Partial<MediaAsset>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const filename = (body.filename || "upload").trim().slice(0, 140);
  const title = (body.title || filename).trim().slice(0, 140);
  const mimeType = (body.mimeType || "image/webp").trim().toLowerCase();
  const url = (body.url || "").trim();

  if (!url) {
    return NextResponse.json(
      { ok: false, message: "File content or URL is required." },
      { status: 400 }
    );
  }

  const err = isValidMediaPayload(mimeType, url);
  if (err) {
    return NextResponse.json({ ok: false, message: err }, { status: 400 });
  }

  const folder = ALLOWED_FOLDERS.has(body.folder as MediaFolder)
    ? (body.folder as MediaFolder)
    : mimeType.startsWith("video/")
    ? "videos"
    : mimeType === "application/pdf"
    ? "documents"
    : "images";

  const saved = await upsertMediaAsset(
    {
      id: body.id,
      filename,
      title,
      folder,
      mimeType,
      fileSize: Number.isFinite(Number(body.fileSize))
        ? Number(body.fileSize)
        : 0,
      width: body.width ?? null,
      height: body.height ?? null,
      url,
      altText: (body.altText || title).trim().slice(0, 240),
    },
    auth.session.email
  );

  await writeAuditLog({
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: body.id ? "media.replace" : "media.upload",
    entityType: "media",
    entityId: saved.id,
    summary: `${body.id ? "Updated" : "Uploaded"} media "${saved.title}" (${saved.folder})`,
    ipAddress: getRequestIp(request),
  });

  return NextResponse.json({ ok: true, asset: saved });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminAccess(request, {
    permission: "manage_media",
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  let body: { action?: "restore"; id?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (body.action === "restore" && body.id) {
    const ok = await setMediaDeletedState(body.id, false);
    if (!ok) {
      return NextResponse.json(
        { ok: false, message: "Media asset not found." },
        { status: 404 }
      );
    }
    await writeAuditLog({
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "media.restore",
      entityType: "media",
      entityId: body.id,
      summary: `Restored media asset ${body.id} from trash`,
      ipAddress: getRequestIp(request),
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json(
    { ok: false, message: "Unsupported media action." },
    { status: 400 }
  );
}
