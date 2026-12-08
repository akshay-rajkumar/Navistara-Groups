import type { MetadataRoute } from "next";
import { getSiteSettings } from "@/lib/cms-store";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getSiteSettings();
  const base = settings.seo.canonicalBaseUrl.replace(/\/+$/, "");

  return {
    rules: {
      userAgent: "*",
      allow:
        settings.seo.robotsAllowPaths.length > 0
          ? settings.seo.robotsAllowPaths
          : "/",
      disallow:
        settings.seo.robotsDisallowPaths.length > 0
          ? settings.seo.robotsDisallowPaths
          : ["/api/", "/admin"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
