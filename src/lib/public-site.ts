import { cache } from "react";
import { getAdminSession } from "@/lib/admin-auth";
import {
  getPageBySlug,
  getSiteSettings,
  listPages,
  listSections,
} from "@/lib/cms-store";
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
} = {}): Promise<PublicSiteBundle> {
  const session = await loadCachedAdminSession();
  const includeDrafts = Boolean(options.previewDraft && session);

  const [settings, sections, pages] = await Promise.all([
    loadCachedSiteSettings(),
    listSections({
      pageSlug: options.pageSlug,
      publicOnly: true,
      includeDrafts,
    }),
    listPages({ publicOnly: true, includeDrafts }),
  ]);

  const maintenanceBlocked = Boolean(settings.maintenance.enabled && !session);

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
  previewDraft = false
): Promise<{
  page: SitePage | null;
  settings: SiteSettings;
  maintenanceBlocked: boolean;
  isAdminPreview: boolean;
}> {
  const session = await loadCachedAdminSession();
  const includeDrafts = Boolean(previewDraft && session);
  const [page, settings] = await Promise.all([
    getPageBySlug(slug, { publicOnly: true, includeDrafts }),
    loadCachedSiteSettings(),
  ]);

  return {
    page,
    settings,
    maintenanceBlocked: Boolean(settings.maintenance.enabled && !session),
    isAdminPreview: includeDrafts,
  };
}
