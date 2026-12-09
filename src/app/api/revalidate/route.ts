import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { verifyRevalidateSecret } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const headerSecret = request.headers.get("x-navistara-revalidate-secret");
  const authHeader = request.headers.get("authorization") || "";
  const bearerSecret = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";

  const candidate = headerSecret || bearerSecret;
  if (!verifyRevalidateSecret(candidate)) {
    return NextResponse.json(
      { ok: false, message: "Invalid revalidation credentials." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  let paths: string[] = [];
  try {
    const body = (await request.json()) as { paths?: unknown };
    if (Array.isArray(body?.paths)) {
      paths = body.paths
        .map((p) => String(p).trim())
        .filter((p) => p.startsWith("/") && !p.startsWith("//") && p.length <= 160);
    }
  } catch {
    // Allow empty body triggers
  }

  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
  revalidatePath("/robots.txt");
  revalidatePath("/roles");
  revalidatePath("/careers");
  revalidatePath("/privacy");
  revalidatePath("/terms");

  for (const p of paths) {
    revalidatePath(p);
  }

  return NextResponse.json(
    {
      ok: true,
      revalidatedAt: new Date().toISOString(),
      pathsCount: paths.length,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
