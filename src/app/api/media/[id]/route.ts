import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getMediaAssetById, sanitizeSafeUrl } from "@/lib/cms-store";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const asset = await getMediaAssetById(id);
  if (!asset || asset.deletedAt) {
    return new NextResponse("Not found", { status: 404 });
  }

  if (asset.url.startsWith("data:")) {
    const commaIdx = asset.url.indexOf(",");
    if (commaIdx === -1) {
      return new NextResponse("Invalid media", { status: 500 });
    }
    const header = asset.url.slice(5, commaIdx);
    const headerParts = header.split(";").filter(Boolean);
    const isBase64 = headerParts.some((p) => p.toLowerCase() === "base64");
    const mimeType = (
      (headerParts[0] && !headerParts[0].includes("=") && headerParts[0].toLowerCase() !== "base64"
        ? headerParts[0]
        : "") ||
      asset.mimeType ||
      "application/octet-stream"
    ).toLowerCase();
    const rawPayload = asset.url.slice(commaIdx + 1);
    let buffer: Buffer;
    try {
      buffer = isBase64
        ? Buffer.from(rawPayload, "base64")
        : Buffer.from(decodeURIComponent(rawPayload), "utf8");
    } catch {
      return new NextResponse("Invalid media", { status: 500 });
    }

    const allowedOrigins = (
      process.env.ALLOWED_ADMIN_ORIGINS ||
      process.env.ADMIN_PANEL_URL ||
      ""
    )
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const requestOrigin = request.headers.get("origin") || "";
    const corsOrigin = allowedOrigins.includes(requestOrigin)
      ? requestOrigin
      : "";

    const etag = `"${crypto
      .createHash("sha256")
      .update(buffer)
      .digest("hex")
      .slice(0, 16)}"`;

    const headers: Record<string, string> = {
      "Content-Type": mimeType,
      "Content-Length": String(buffer.length),
      "Cache-Control": "public, no-cache, must-revalidate",
      ETag: etag,
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "cross-origin",
      ...(corsOrigin
        ? {
            "Access-Control-Allow-Origin": corsOrigin,
            Vary: "Origin",
          }
        : {}),
    };

    // Sandbox non-raster active formats (SVG/PDF) so embedded scripts cannot execute on origin
    if (
      mimeType === "image/svg+xml" ||
      mimeType === "application/pdf" ||
      !mimeType.startsWith("image/")
    ) {
      headers["Content-Security-Policy"] =
        "default-src 'none'; sandbox; style-src 'unsafe-inline'";
    }

    if (request.headers.get("if-none-match") === etag) {
      return new NextResponse(null, { status: 304, headers });
    }

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers,
    });
  }

  const safeTarget = sanitizeSafeUrl(asset.url);
  if (!safeTarget) {
    return new NextResponse("Invalid media destination", { status: 400 });
  }

  return NextResponse.redirect(new URL(safeTarget, request.url));
}
