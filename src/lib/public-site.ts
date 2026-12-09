import { cache } from "react";
import { getAdminSession, verifyPreviewToken } from "@/lib/admin-auth";
import {
  getPageBySlug,
  getSiteSettings,
  listPages,
  listSections,
} from "@/lib/cms-store";
import { getDbPool, isDatabaseConfigured, readLocalStore } from "@/lib/db";
import type { SitePage, SiteSection, SiteSettings } from "@/lib/cms-types";

export const loadCachedSiteSettings = cache(getSiteSettings);
const loadCachedAdminSession = cache(getAdminSession);

export interface PublicSiteBundle {
  settings: SiteSettings;
  sections: SiteSection[];
  pages: SitePage[];
  isAdminPreview: boolean;
  maintenanceBlocked: boolean;
}

export async function loadPublicSiteBundle(options: {
  pageSlug?: string;
  previewDraft?: boolean;
  previewToken?: string;
} = {}): Promise<PublicSiteBundle> {
  const [session, hasValidPreview] = await Promise.all([
    loadCachedAdminSession(),
    options.previewDraft && options.previewToken
      ? verifyPreviewToken(options.previewToken)
      : Promise.resolve(false),
  ]);
  const authorizedPreview = Boolean(session || hasValidPreview);
  const includeDrafts = Boolean(options.previewDraft && authorizedPreview);

  const [settings, sections, pages] = await Promise.all([
    loadCachedSiteSettings(),
    listSections({
      pageSlug: options.pageSlug,
      publicOnly: true,
      includeDrafts,
    }),
    listPages({ publicOnly: true, includeDrafts }),
  ]);

  const maintenanceBlocked = Boolean(
    settings.maintenance.enabled && !authorizedPreview
  );

  return {
    settings,
    sections,
    pages,
    isAdminPreview: includeDrafts,
    maintenanceBlocked,
  };
}

export async function loadPublicPageBySlug(
  slug: string,
  previewDraft = false,
  previewToken?: string
): Promise<{
  page: SitePage | null;
  settings: SiteSettings;
  maintenanceBlocked: boolean;
  isAdminPreview: boolean;
}> {
  const [session, hasValidPreview] = await Promise.all([
    loadCachedAdminSession(),
    previewDraft && previewToken
      ? verifyPreviewToken(previewToken)
      : Promise.resolve(false),
  ]);
  const authorizedPreview = Boolean(session || hasValidPreview);
  const includeDrafts = Boolean(previewDraft && authorizedPreview);
  const [page, settings] = await Promise.all([
    getPageBySlug(slug, { publicOnly: true, includeDrafts }),
    loadCachedSiteSettings(),
  ]);

  return {
    page,
    settings,
    maintenanceBlocked: Boolean(
      settings.maintenance.enabled && !authorizedPreview
    ),
    isAdminPreview: includeDrafts,
  };
}

/**
 * Computes a lightweight watermark across all public CMS tables so open browser
 * tabs can detect updates made from the standalone Admin Panel and refresh cleanly.
 */
export async function getPublicSyncVersion(): Promise<string> {
  if (isDatabaseConfigured()) {
    try {
      const pool = await getDbPool();
      const res = await pool.query(`
        SELECT CONCAT_WS(':',
          GREATEST(
            COALESCE((SELECT MAX(updated_at) FROM site_settings), 'epoch'::timestamptz),
            COALESCE((SELECT MAX(updated_at) FROM site_sections), 'epoch'::timestamptz),
            COALESCE((SELECT MAX(updated_at) FROM site_pages), 'epoch'::timestamptz),
            COALESCE((SELECT MAX(updated_at) FROM ecosystem_divisions), 'epoch'::timestamptz),
            COALESCE((SELECT MAX(updated_at) FROM innovation_projects), 'epoch'::timestamptz),
            COALESCE((SELECT MAX(updated_at) FROM company_roles), 'epoch'::timestamptz),
            COALESCE((SELECT MAX(created_at) FROM media_assets), 'epoch'::timestamptz)
          )::text,
          (SELECT COUNT(*)::int FROM site_sections WHERE deleted_at IS NULL),
          (SELECT COUNT(*)::int FROM site_pages WHERE deleted_at IS NULL),
          (SELECT COUNT(*)::int FROM ecosystem_divisions),
          (SELECT COUNT(*)::int FROM innovation_projects),
          (SELECT COUNT(*)::int FROM company_roles),
          (SELECT COUNT(*)::int FROM media_assets WHERE deleted_at IS NULL)
        ) AS version
      `);
      return String(res.rows[0]?.version || "0");
    } catch {
      // Fallback below
    }
  }
  try {
    const store = readLocalStore();
    return String(store.settings?.updatedAt || "local");
  } catch {
    return "0";
  }
}
