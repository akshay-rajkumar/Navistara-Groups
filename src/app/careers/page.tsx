import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Briefcase, Sparkles } from "lucide-react";
import { COMPANY_CONFIG } from "@/config/company";
import { getPublicCards } from "@/lib/db";
import { loadPublicPageBySlug } from "@/lib/public-site";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MaintenanceView } from "@/components/layout/MaintenanceView";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { page, settings } = await loadPublicPageBySlug("/careers");
  return {
    title: page?.seoTitle || "Careers",
    description:
      page?.seoDescription ||
      `Explore future collaboration and career opportunities across ${settings.siteName || COMPANY_CONFIG.brand.name}.`,
    keywords: page?.seoKeywords,
    openGraph: page?.ogImage ? { images: [page.ogImage] } : undefined,
    alternates: page?.canonicalUrl ? { canonical: page.canonicalUrl } : undefined,
  };
}

export default async function CareersPage({
  searchParams,
}: {
  searchParams: Promise<{ previewDraft?: string; previewToken?: string }>;
}) {
  const params = await searchParams;
  const [{ divisions }, { page, settings, maintenanceBlocked }] =
    await Promise.all([
      getPublicCards(),
      loadPublicPageBySlug(
        "/careers",
        params?.previewDraft === "1",
        params?.previewToken
      ),
    ]);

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

          <div className="mt-8 glass-panel rounded-3xl p-8 md:p-12">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-gold/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-gold">
              <Briefcase className="h-3.5 w-3.5" />
              <span>{page.subtitle || "Careers & Talent"}</span>
            </span>

            <h1 className="mt-5 font-display text-4xl font-bold text-pure sm:text-5xl">
              {page.heroHeading || COMPANY_CONFIG.careers.heading}
            </h1>
            <p className="mt-5 text-base leading-relaxed text-platinum sm:text-lg">
              {page.heroDescription || COMPANY_CONFIG.careers.summary}
            </p>

            <div className="mt-10 grid gap-5 sm:grid-cols-2">
              {divisions.slice(0, 4).map((div) => (
                <div
                  key={div.id}
                  className="rounded-2xl border border-pure/10 bg-midnight/45 p-5"
                >
                  <div className="text-xs font-mono text-gold">
                    DIVISION {div.code}
                  </div>
                  <h2 className="mt-1 font-display text-lg font-semibold text-pure">
                    {div.name}
                  </h2>
                  <p className="mt-2 text-sm text-platinum/80">
                    {div.description}
                  </p>
                </div>
              ))}
            </div>

            {page.blocks.map((block) => (
              <div
                key={block.id}
                className="mt-8 rounded-2xl border border-pure/10 bg-midnight/40 p-6"
              >
                <h2 className="font-display text-xl font-semibold text-pure">
                  {block.heading}
                </h2>
                {block.body && (
                  <p className="mt-2 text-sm leading-relaxed text-platinum">
                    {block.body}
                  </p>
                )}
              </div>
            ))}

            <div className="mt-10 rounded-2xl border border-electric/30 bg-electric/10 p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
                <div>
                  <h2 className="font-display text-base font-semibold text-pure">
                    Interested in Collaborating?
                  </h2>
                  <p className="text-xs text-platinum/80">
                    Submit your profile or partnership inquiry directly through our contact portal.
                  </p>
                </div>
              </div>
              <Link
                href="/#contact"
                className="inline-flex shrink-0 items-center justify-center rounded-full bg-electric px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-pure hover:bg-[#4c88ff] transition"
              >
                Reach Out
              </Link>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
