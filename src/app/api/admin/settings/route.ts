import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getRequestIp, hasPermission, requireAdminAccess } from "@/lib/admin-auth";
import {
  getRevisionById,
  getSiteSettings,
  sanitizeSafeUrl,
  updateSiteSettings,
  writeAuditLog,
} from "@/lib/cms-store";
import type { SiteSettings } from "@/lib/cms-types";

export const dynamic = "force-dynamic";

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

export async function GET(request: NextRequest) {
  const auth = await requireAdminAccess(request);
  if (!auth.ok) return auth.response;

  const settings = await getSiteSettings();
  return NextResponse.json(
    { ok: true, settings },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminAccess(request, { mutating: true });
  if (!auth.ok) return auth.response;

  const canManageSettings = hasPermission(auth.session, "manage_settings");
  const canManageSeo = hasPermission(auth.session, "manage_seo");
  if (!canManageSettings && !canManageSeo) {
    return NextResponse.json(
      { ok: false, message: "Insufficient permissions to edit site settings." },
      { status: 403 }
    );
  }

  let body: Partial<SiteSettings>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const current = await getSiteSettings();

  // Only Super Admin may update external script integrations
  let trustedHeadScriptUrl = current.integrations.trustedHeadScriptUrl;
  if (
    body.integrations?.trustedHeadScriptUrl !== undefined &&
    body.integrations.trustedHeadScriptUrl !==
      current.integrations.trustedHeadScriptUrl
  ) {
    if (auth.session.role !== "super_admin") {
      return NextResponse.json(
        {
          ok: false,
          message: "Only Super Admin can change external integration scripts.",
        },
        { status: 403 }
      );
    }
    const rawScript = body.integrations.trustedHeadScriptUrl.trim();
    if (rawScript) {
      try {
        const parsed = new URL(rawScript);
        if (parsed.protocol !== "https:") {
          return NextResponse.json(
            { ok: false, message: "External script URL must use HTTPS." },
            { status: 400 }
          );
        }
        trustedHeadScriptUrl = rawScript;
      } catch {
        return NextResponse.json(
          { ok: false, message: "Invalid external script URL." },
          { status: 400 }
        );
      }
    } else {
      trustedHeadScriptUrl = "";
    }
  }

  const gaId = (
    body.integrations?.googleAnalyticsId ??
    current.integrations.googleAnalyticsId
  ).trim();
  if (gaId && !/^(G|GT|GTM)-[A-Z0-9-]+$/i.test(gaId)) {
    return NextResponse.json(
      {
        ok: false,
        message: "Analytics ID must match G-XXXX, GT-XXXX, or GTM-XXXX format.",
      },
      { status: 400 }
    );
  }

  const sanitizedTheme = {
    primaryColor: HEX_RE.test(body.theme?.primaryColor || "")
      ? body.theme!.primaryColor
      : current.theme.primaryColor,
    goldColor: HEX_RE.test(body.theme?.goldColor || "")
      ? body.theme!.goldColor
      : current.theme.goldColor,
    backgroundColor: HEX_RE.test(body.theme?.backgroundColor || "")
      ? body.theme!.backgroundColor
      : current.theme.backgroundColor,
    surfaceColor: HEX_RE.test(body.theme?.surfaceColor || "")
      ? body.theme!.surfaceColor
      : current.theme.surfaceColor,
    defaultMode:
      body.theme?.defaultMode === "light" ? ("light" as const) : ("dark" as const),
    enable3DDefault:
      body.theme?.enable3DDefault ?? current.theme.enable3DDefault,
  };

  const nextSettings: SiteSettings = {
    ...(canManageSettings
      ? {
          ...current,
          siteName: (body.siteName ?? current.siteName).trim() || current.siteName,
          shortName: (body.shortName ?? current.shortName).trim() || current.shortName,
          primaryTagline: (body.primaryTagline ?? current.primaryTagline).trim(),
          secondaryTagline: (body.secondaryTagline ?? current.secondaryTagline).trim(),
          closingStatement: (body.closingStatement ?? current.closingStatement).trim(),
          logoUrl:
            sanitizeSafeUrl(body.logoUrl, { allowDataImage: true }) ||
            current.logoUrl,
          faviconUrl:
            sanitizeSafeUrl(body.faviconUrl, { allowDataImage: true }) ||
            current.faviconUrl,
          contactEmail: (body.contactEmail ?? current.contactEmail).trim(),
          contactPhone: (body.contactPhone ?? current.contactPhone).trim(),
          regionLabel: (body.regionLabel ?? current.regionLabel).trim(),
          registeredLocation: (
            body.registeredLocation ?? current.registeredLocation
          ).trim(),
          socialLinks: Array.isArray(body.socialLinks)
            ? body.socialLinks
                .map((s) => ({
                  label: String(s.label || "").trim(),
                  href: sanitizeSafeUrl(s.href) || "",
                }))
                .filter((s) => s.label && s.href)
            : current.socialLinks,
          navItems: Array.isArray(body.navItems)
            ? body.navItems
                .map((n, idx) => ({
                  id: String(n.id || `nav-${idx + 1}`),
                  label: String(n.label || "").trim(),
                  href: sanitizeSafeUrl(n.href, { allowHash: true }) || "/",
                  sectionId: n.sectionId ? String(n.sectionId).trim() : undefined,
                  visible: Boolean(n.visible),
                  sortOrder: Number.isFinite(Number(n.sortOrder))
                    ? Number(n.sortOrder)
                    : idx + 1,
                }))
                .filter((n) => n.label)
            : current.navItems,
          footerLinks: Array.isArray(body.footerLinks)
            ? body.footerLinks
                .map((f, idx) => ({
                  id: String(f.id || `footer-${idx + 1}`),
                  group:
                    f.group === "Governance"
                      ? ("Governance" as const)
                      : ("Enterprise" as const),
                  label: String(f.label || "").trim(),
                  href: sanitizeSafeUrl(f.href, { allowHash: true }) || "/",
                  visible: Boolean(f.visible),
                }))
                .filter((f) => f.label)
            : current.footerLinks,
          theme: sanitizedTheme,
          homepage: {
            ...current.homepage,
            ...(body.homepage ?? {}),
          },
          maintenance: {
            ...current.maintenance,
            ...(body.maintenance ?? {}),
          },
        }
      : current),
    seo: canManageSeo
      ? {
          ...current.seo,
          ...(body.seo ?? {}),
          ogImage:
            sanitizeSafeUrl(body.seo?.ogImage, { allowDataImage: true }) ||
            current.seo.ogImage,
          canonicalBaseUrl:
            sanitizeSafeUrl(body.seo?.canonicalBaseUrl) ||
            current.seo.canonicalBaseUrl,
        }
      : current.seo,
    integrations: canManageSettings
      ? {
          googleAnalyticsId: gaId,
          siteVerificationMeta: (
            body.integrations?.siteVerificationMeta ??
            current.integrations.siteVerificationMeta
          )
            .trim()
            .slice(0, 180),
          trustedHeadScriptUrl,
        }
      : current.integrations,
    updatedBy: auth.session.email,
    updatedAt: new Date().toISOString(),
  };

  const saved = await updateSiteSettings(nextSettings, auth.session.email);

  await writeAuditLog({
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "settings.update",
    entityType: "settings",
    entityId: "global",
    summary: `Updated website settings${saved.maintenance.enabled ? " (Maintenance Mode ON)" : ""}`,
    ipAddress: getRequestIp(request),
  });

  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
  revalidatePath("/robots.txt");
  return NextResponse.json({ ok: true, settings: saved });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminAccess(request, {
    permission: "manage_settings",
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  let body: { action?: string; revisionId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (body.action === "restore_revision" && body.revisionId) {
    const rev = await getRevisionById(body.revisionId);
    if (!rev || rev.entityType !== "settings") {
      return NextResponse.json(
        { ok: false, message: "Settings revision not found." },
        { status: 404 }
      );
    }
    const saved = await updateSiteSettings(
      rev.snapshot as unknown as SiteSettings,
      auth.session.email
    );
    await writeAuditLog({
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "settings.restore_revision",
      entityType: "settings",
      entityId: "global",
      summary: `Restored settings revision ${rev.id}`,
      ipAddress: getRequestIp(request),
    });
    revalidatePath("/", "layout");
    return NextResponse.json({ ok: true, settings: saved });
  }

  return NextResponse.json(
    { ok: false, message: "Unsupported settings action." },
    { status: 400 }
  );
}
