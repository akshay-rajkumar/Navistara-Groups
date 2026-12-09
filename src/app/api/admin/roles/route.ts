import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getRequestIp, requireAdminAccess } from "@/lib/admin-auth";
import { upsertRole, type ManagedRole } from "@/lib/db";
import { writeAuditLog } from "@/lib/cms-store";
import type { RoleCategory } from "@/config/company";

const ALLOWED_CATEGORIES = new Set<RoleCategory>(["founder_ceo", "employee"]);
const MAX_DATA_URL_BYTES = 800_000;

function slugifyId(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function sanitizePhotoUrl(raw: unknown): { value: string | null; error?: string } {
  if (typeof raw !== "string") return { value: null };
  const trimmed = raw.trim();
  if (!trimmed) return { value: null };

  if (/^data:image\/(png|jpe?g|webp|avif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    if (trimmed.length > MAX_DATA_URL_BYTES) {
      return {
        value: null,
        error: "Uploaded image is too large. Please choose a smaller photo.",
      };
    }
    return { value: trimmed };
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return { value: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return { value: trimmed };
    }
  } catch {
    // invalid URL handled below
  }

  return {
    value: null,
    error: "Photo must be an uploaded image, a site path (/...), or an http(s) URL.",
  };
}

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await requireAdminAccess(request, {
    permission: "manage_content",
    mutating: true,
  });
  if (!auth.ok) return auth.response;
  const session = auth.session;

  let body: Partial<ManagedRole>;
  try {
    body = (await request.json()) as Partial<ManagedRole>;
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const name = (body.name || "").trim();
  const roleTitle = (body.roleTitle || "").trim();
  const department = (body.department || "").trim();
  const responsibilities = (body.responsibilities || "").trim();
  const id = slugifyId(body.id || `${name}-${roleTitle}`);

  if (!id || !name || !roleTitle || !responsibilities) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "Name, Role Title, and what they do in the company are required.",
      },
      { status: 400 }
    );
  }

  const category: RoleCategory = ALLOWED_CATEGORIES.has(
    body.category as RoleCategory
  )
    ? (body.category as RoleCategory)
    : "employee";

  const photoCheck = sanitizePhotoUrl(body.photoUrl);
  if (photoCheck.error) {
    return NextResponse.json(
      { ok: false, message: photoCheck.error },
      { status: 400 }
    );
  }

  const accentHex = /^#[0-9A-Fa-f]{6}$/.test(body.accentHex || "")
    ? String(body.accentHex)
    : category === "founder_ceo"
    ? "#D4AF37"
    : "#397BFF";

  try {
    const saved = await upsertRole(
      {
        id,
        name,
        roleTitle,
        category,
        department:
          department ||
          (category === "founder_ceo"
            ? "Executive Leadership"
            : "Navistara Team"),
        responsibilities,
        photoUrl: photoCheck.value,
        accentHex,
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
      action: "role.upsert",
      entityType: "role",
      entityId: saved.id,
      summary: `Saved company role "${saved.name}" (${saved.roleTitle})`,
      ipAddress: getRequestIp(request),
    });
    revalidatePath("/");
    revalidatePath("/roles");
    return NextResponse.json({ ok: true, role: saved });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error ? err.message : "Failed to save company role.",
      },
      { status: 500 }
    );
  }
}
