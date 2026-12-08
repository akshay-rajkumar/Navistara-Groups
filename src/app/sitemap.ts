import type { MetadataRoute } from "next";
import { getSiteSettings, listPages } from "@/lib/cms-store";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [settings, pages] = await Promise.all([
    getSiteSettings(),
    listPages({ publicOnly: true }),
  ]);
  const base = settings.seo.canonicalBaseUrl.replace(/\/+$/, "");
  const now = new Date();

  const entries: MetadataRoute.Sitemap = pages.map((page) => ({
    url: page.slug === "/" ? base : `${base}${page.slug}`,
    lastModified: page.updatedAt ? new Date(page.updatedAt) : now,
    changeFrequency: page.slug === "/" ? "weekly" : "monthly",
    priority: page.slug === "/" ? 1 : 0.75,
  }));

  for (const extra of settings.seo.sitemapExtraPaths || []) {
    const clean = extra.startsWith("/") ? extra : `/${extra}`;
    const url = `${base}${clean}`;
    if (!entries.some((e) => e.url === url)) {
      entries.push({
        url,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.6,
      });
    }
  }

  return entries;
}
