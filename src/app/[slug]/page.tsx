import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Sparkles } from "lucide-react";
import { loadPublicPageBySlug, loadPublicSiteBundle } from "@/lib/public-site";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MaintenanceView } from "@/components/layout/MaintenanceView";
import { CustomCmsSection } from "@/components/sections/CustomCmsSection";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { page } = await loadPublicPageBySlug(`/${slug}`);
  if (!page) return { title: "Page Not Found" };
  return {
    title: page.seoTitle || page.title,
    description: page.seoDescription || page.heroDescription,
    keywords: page.seoKeywords,
    openGraph: page.ogImage ? { images: [page.ogImage] } : undefined,
    alternates: page.canonicalUrl ? { canonical: page.canonicalUrl } : undefined,
  };
}

export default async function DynamicCmsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ previewDraft?: string; previewToken?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const previewDraft = query?.previewDraft === "1";
  const previewToken = query?.previewToken;

  const [{ page, settings, maintenanceBlocked, isAdminPreview }, bundle] =
    await Promise.all([
      loadPublicPageBySlug(`/${slug}`, previewDraft, previewToken),
      loadPublicSiteBundle({
        pageSlug: `/${slug}`,
        previewDraft,
        previewToken,
      }),
    ]);

  if (maintenanceBlocked) return <MaintenanceView settings={settings} />;
  if (!page) notFound();

  return (
    <div className="min-h-screen bg-space text-pure flex flex-col">
      <Navbar visible />
      <main id="main-content" className="flex-1 px-6 pt-32 pb-24 md:px-12">
        <div className="mx-auto max-w-6xl">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-electric hover:text-gold transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>

          <header className="mt-8 glass-panel rounded-3xl p-8 md:p-12">
            {page.subtitle && (
              <span className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-gold/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-gold">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{page.subtitle}</span>
              </span>
            )}
            <h1 className="mt-5 font-display text-4xl font-bold text-pure sm:text-5xl">
              {page.heroHeading || page.title}
            </h1>
            {page.heroDescription && (
              <p className="mt-4 max-w-3xl text-base leading-relaxed text-platinum sm:text-lg">
                {page.heroDescription}
              </p>
            )}
          </header>

          <div
            className={`mt-10 ${
              page.layout === "grid"
                ? "grid gap-6 md:grid-cols-2"
                : "space-y-6"
            }`}
          >
            {page.blocks.map((block) => (
              <section
                key={block.id}
                className="glass-panel rounded-3xl p-7 md:p-9 space-y-4"
              >
                <h2 className="font-display text-2xl font-bold text-pure">
                  {block.heading}
                </h2>
                {block.subheading && (
                  <p className="text-sm font-medium text-gold">
                    {block.subheading}
                  </p>
                )}
                {block.imageUrl && (
                  <div className="overflow-hidden rounded-2xl border border-pure/10 bg-midnight">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={block.imageUrl}
                      alt={block.heading}
                      className="max-h-[420px] w-full object-cover"
                    />
                  </div>
                )}
                {block.videoUrl && (
                  <video
                    src={block.videoUrl}
                    controls
                    className="max-h-[420px] w-full rounded-2xl border border-pure/10"
                  />
                )}
                {block.body && (
                  <p className="text-sm leading-relaxed text-platinum sm:text-base whitespace-pre-line">
                    {block.body}
                  </p>
                )}
                {block.buttonLabel && block.buttonHref && (
                  <Link
                    href={block.buttonHref}
                    className="inline-flex items-center rounded-full bg-electric px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-pure hover:bg-[#4e8aff] transition"
                  >
                    {block.buttonLabel}
                  </Link>
                )}
              </section>
            ))}
          </div>

          {bundle.sections.length > 0 && (
            <div className="mt-12 space-y-6">
              {bundle.sections.map((sec) => (
                <CustomCmsSection key={sec.id} section={sec} />
              ))}
            </div>
          )}
        </div>
      </main>
      {isAdminPreview && (
        <div className="fixed bottom-4 right-4 z-[90] flex items-center gap-3 rounded-full border border-gold/60 bg-space/90 px-4 py-2 text-xs text-gold shadow-2xl backdrop-blur-xl">
          <span className="h-2 w-2 rounded-full bg-gold animate-pulse" />
          <span className="font-semibold">Admin Draft Preview</span>
          <Link
            href="/admin"
            className="rounded-full bg-gold px-3 py-1 text-[11px] font-bold text-space"
          >
            Back to Console
          </Link>
        </div>
      )}
      <Footer />
    </div>
  );
}
