import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { COMPANY_CONFIG } from "@/config/company";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: `Terms and conditions for ${COMPANY_CONFIG.brand.name}.`,
};

export default function TermsPage() {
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
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-gold/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-gold">
              <FileText className="h-3.5 w-3.5" />
              <span>Terms & Conditions</span>
            </span>

            <h1 className="font-display text-4xl font-bold text-pure">
              Terms & Conditions
            </h1>

            <section className="space-y-3 text-sm leading-relaxed text-platinum sm:text-base">
              <h2 className="font-display text-xl font-semibold text-pure">
                1. Informational & Conceptual Visualizations
              </h2>
              <p>
                All architectural campus renderings, lobby previews, and conceptual roadmaps presented on this website illustrate the strategic future vision of {COMPANY_CONFIG.brand.name} and do not represent an existing physical headquarters or completed commercial facility unless explicitly stated.
              </p>
            </section>

            <section className="space-y-3 text-sm leading-relaxed text-platinum sm:text-base">
              <h2 className="font-display text-xl font-semibold text-pure">
                2. Division Status & Regulatory Disclosures
              </h2>
              <p>
                Business divisions distinguish between active services, registered NIC activity areas, and future initiatives. Education initiatives remain subject to applicable approvals, and Navistara Ventures represents a future business development vision rather than regulated financial advisory or public investment solicitation.
              </p>
            </section>

            <section className="space-y-3 text-sm leading-relaxed text-platinum sm:text-base">
              <h2 className="font-display text-xl font-semibold text-pure">
                3. Intellectual Property
              </h2>
              <p>
                The {COMPANY_CONFIG.brand.name} name, emblem, and original digital materials on this website are protected and may not be reproduced or modified without authorization.
              </p>
            </section>
          </article>
        </div>
      </main>
      <Footer />
    </div>
  );
}
