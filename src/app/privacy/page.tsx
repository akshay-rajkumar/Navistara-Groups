import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";
import { COMPANY_CONFIG } from "@/config/company";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `Privacy policy for ${COMPANY_CONFIG.brand.name}.`,
};

export default function PrivacyPage() {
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
              <span>Privacy Policy</span>
            </span>

            <h1 className="font-display text-4xl font-bold text-pure">
              Privacy Policy
            </h1>
            <p className="text-sm text-platinum/70">
              Effective for {COMPANY_CONFIG.brand.name} ({COMPANY_CONFIG.registration.registeredLocation})
            </p>

            <section className="space-y-3 text-sm leading-relaxed text-platinum sm:text-base">
              <h2 className="font-display text-xl font-semibold text-pure">
                1. Information Collected via Inquiries
              </h2>
              <p>
                When you voluntarily submit an inquiry through our contact form, we collect the name, email address, optional phone number, organization name, selected business division, and message you provide solely to respond to your request.
              </p>
            </section>

            <section className="space-y-3 text-sm leading-relaxed text-platinum sm:text-base">
              <h2 className="font-display text-xl font-semibold text-pure">
                2. Local Accessibility Preferences
              </h2>
              <p>
                If you toggle Reduced Motion / Lite Mode, your browser stores that preference locally in <code className="text-gold">localStorage</code> so your accessibility choice persists across visits. No third-party advertising trackers are used.
              </p>
            </section>

            <section className="space-y-3 text-sm leading-relaxed text-platinum sm:text-base">
              <h2 className="font-display text-xl font-semibold text-pure">
                3. Data Protection & Contact
              </h2>
              <p>
                We do not sell or lease visitor inquiry details. Inquiries submitted when a live delivery backend is active are used strictly for business communication.
              </p>
            </section>
          </article>
        </div>
      </main>
      <Footer />
    </div>
  );
}
