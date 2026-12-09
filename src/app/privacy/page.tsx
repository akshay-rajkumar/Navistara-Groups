import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Shield } from "lucide-react";
import { loadPublicPageBySlug } from "@/lib/public-site";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MaintenanceView } from "@/components/layout/MaintenanceView";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { page, settings } = await loadPublicPageBySlug("/privacy");
  return {
    title: page?.seoTitle || "Privacy Policy",
    description: page?.seoDescription || `Privacy policy for ${settings.siteName}.`,
    keywords: page?.seoKeywords,
    openGraph: page?.ogImage ? { images: [page.ogImage] } : undefined,
    alternates: page?.canonicalUrl ? { canonical: page.canonicalUrl } : undefined,
  };
}

export default async function PrivacyPage({
  searchParams,
}: {
  searchParams: Promise<{ previewDraft?: string; previewToken?: string }>;
}) {
  const params = await searchParams;
  const { page, settings, maintenanceBlocked } = await loadPublicPageBySlug(
    "/privacy",
    params?.previewDraft === "1",
    params?.previewToken
  );

  if (maintenanceBlocked) return <MaintenanceView settings={settings} />;
  if (!page) notFound();

  return (
    <div className="min-h-screen bg-space text-pure flex flex-col">
      <Navbar visible />
      <main id="main-content" className="flex-1 px-6 pt-32 pb-24 md:px-12">
        <div className="mx-auto max-w-4xl">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-electric hover:text-gold transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>

          <article className="mt-8 glass-panel rounded-3xl p-8 md:p-12 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-electric/35 bg-electric/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-electric">
              <Shield className="h-3.5 w-3.5" />
              <span>{page.subtitle || "Privacy Policy"}</span>
            </span>

            <h1 className="font-display text-4xl font-bold text-pure">
              {page.heroHeading || page.title}
            </h1>
            <p className="text-sm text-platinum/70">
              {page.heroDescription ||
                `Effective for ${settings.siteName} (${settings.registeredLocation})`}
            </p>

            {page.blocks.map((block) => (
              <section
                key={block.id}
                className="space-y-3 text-sm leading-relaxed text-platinum sm:text-base"
              >
                <h2 className="font-display text-xl font-semibold text-pure">
                  {block.heading}
                </h2>
                {block.body && <p>{block.body}</p>}
              </section>
            ))}
          </article>
        </div>
      </main>
      <Footer />
    </div>
  );
}
