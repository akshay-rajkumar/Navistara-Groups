import { NextRequest, NextResponse } from "next/server";
import { getMediaAssetById } from "@/lib/cms-store";

export async function GET(
  _request: NextRequest,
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
    const mimeType = header.split(";")[0] || asset.mimeType || "application/octet-stream";
    const base64 = asset.url.slice(commaIdx + 1);
    const buffer = Buffer.from(base64, "base64");

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Length": String(buffer.length),
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  return NextResponse.redirect(asset.url);
}
