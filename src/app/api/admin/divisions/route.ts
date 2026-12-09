import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getRequestIp, requireAdminAccess } from "@/lib/admin-auth";
import {
  upsertDivision,
  type ManagedDivision,
} from "@/lib/db";
import { writeAuditLog } from "@/lib/cms-store";
import type {
  BusinessDivision,
  DivisionClassification,
} from "@/config/company";

const ALLOWED_ICONS = new Set<BusinessDivision["iconName"]>([
  "Cpu",
  "Film",
  "Utensils",
  "Truck",
  "GraduationCap",
  "Building2",
  "Compass",
  "Sparkles",
]);

const ALLOWED_CLASSIFICATIONS = new Set<DivisionClassification>([
  "Active Services",
  "Registered Activity Area",
  "Future Initiative",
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

  let body: Partial<ManagedDivision>;
  try {
    body = (await request.json()) as Partial<ManagedDivision>;
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const name = (body.name || "").trim();
  const code = (body.code || "").trim();
  const tagline = (body.tagline || "").trim();
  const description = (body.description || "").trim();
  const id = slugifyId(body.id || name);

  if (!id || !name || !code || !tagline || !description) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "Code, Name, Tagline, and Description are required for a division card.",
      },
      { status: 400 }
    );
  }

  const classifications = (Array.isArray(body.classifications)
    ? body.classifications
    : []
  ).filter((c): c is DivisionClassification =>
    ALLOWED_CLASSIFICATIONS.has(c as DivisionClassification)
  );

  const highlights = (Array.isArray(body.highlights) ? body.highlights : [])
    .map((h) => String(h).trim())
    .filter(Boolean);

  const iconName = ALLOWED_ICONS.has(
    body.iconName as BusinessDivision["iconName"]
  )
    ? (body.iconName as BusinessDivision["iconName"])
    : "Cpu";

  const accentHex = /^#[0-9A-Fa-f]{6}$/.test(body.accentHex || "")
    ? String(body.accentHex)
    : "#397BFF";

  try {
    const saved = await upsertDivision(
      {
        id,
        code,
        name,
        tagline,
        description,
        classifications:
          classifications.length > 0 ? classifications : ["Future Initiative"],
        highlights,
        accentHex,
        iconName,
        disclaimer: body.disclaimer?.trim() || undefined,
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
      action: "division.upsert",
      entityType: "division",
      entityId: saved.id,
      summary: `Saved division "${saved.name}"`,
      ipAddress: getRequestIp(request),
    });
    revalidatePath("/");
    return NextResponse.json({ ok: true, division: saved });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error ? err.message : "Failed to save division card.",
      },
      { status: 500 }
    );
  }
}
