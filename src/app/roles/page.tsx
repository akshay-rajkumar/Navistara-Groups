import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { COMPANY_CONFIG } from "@/config/company";
import { loadLivePublicCards } from "@/lib/realtime";
import { loadPublicPageBySlug } from "@/lib/public-site";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MaintenanceView } from "@/components/layout/MaintenanceView";
import { LiveRolesSection } from "@/components/realtime/LiveContentBridges";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { page, settings } = await loadPublicPageBySlug("/roles");
  return {
    title: page?.seoTitle || "Company Roles & Leadership",
    description:
      page?.seoDescription ||
      `Meet the CEO, founders, and team members powering ${settings.siteName || COMPANY_CONFIG.brand.name}.`,
    keywords: page?.seoKeywords,
    openGraph: page?.ogImage ? { images: [page.ogImage] } : undefined,
    alternates: page?.canonicalUrl ? { canonical: page.canonicalUrl } : undefined,
  };
}

export default async function RolesPage({
  searchParams,
}: {
  searchParams: Promise<{ previewDraft?: string; previewToken?: string }>;
}) {
  const params = await searchParams;
  const [{ roles, sealedQueries }, { page, settings, maintenanceBlocked }] =
    await Promise.all([
      loadLivePublicCards(),
      loadPublicPageBySlug(
        "/roles",
        params?.previewDraft === "1",
        params?.previewToken
      ),
    ]);

  if (maintenanceBlocked) return <MaintenanceView settings={settings} />;
  if (!page) notFound();

  return (
    <div className="min-h-screen bg-space text-pure flex flex-col">
      <Navbar visible />
      <main id="main-content" className="flex-1">
        <LiveRolesSection
          initialRoles={roles}
          sealedQuery={sealedQueries?.roles ?? null}
          standalone
        />
      </main>
      <Footer />
    </div>
  );
}
