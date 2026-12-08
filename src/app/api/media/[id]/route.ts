import { NextRequest, NextResponse } from "next/server";
import { getMediaAssetById, sanitizeSafeUrl } from "@/lib/cms-store";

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
    const mimeType = (
      header.split(";")[0] ||
      asset.mimeType ||
      "application/octet-stream"
    ).toLowerCase();
    const base64 = asset.url.slice(commaIdx + 1);
    const buffer = Buffer.from(base64, "base64");

    const headers: Record<string, string> = {
      "Content-Type": mimeType,
      "Content-Length": String(buffer.length),
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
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

    return new NextResponse(buffer, {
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
