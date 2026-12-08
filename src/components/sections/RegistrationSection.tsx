"use client";

import React from "react";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { COMPANY_CONFIG } from "@/config/company";
import type { SectionContent } from "@/lib/cms-types";
import { TextReveal } from "@/components/ui/TextReveal";

export function RegistrationSection({
  sectionContent,
}: {
  sectionContent?: SectionContent;
}) {
  const reg = sectionContent?.registration || COMPANY_CONFIG.registration;
  const badgeText = sectionContent?.badgeText || "Corporate Registration";
  const heading =
    sectionContent?.heading || "Verified Enterprise Foundations";

  const rows = [
    { label: "Enterprise Name", value: reg.enterpriseName },
    { label: "Enterprise Classification", value: reg.classification },
    { label: "Major Activity", value: reg.majorActivity },
    { label: "Enterprise Registration Date", value: reg.enterpriseRegistrationDate },
    { label: "Udyam Registration Date", value: reg.udyamRegistrationDate },
    { label: "Registered Location", value: reg.registeredLocation },
  ];

  return (
    <section
      id="registration"
      aria-labelledby="registration-heading"
      className="relative py-24 md:py-32 px-6 md:px-12"
    >
      <div className="mx-auto max-w-6xl">
        <div className="glass-panel rounded-3xl p-8 md:p-12 border border-platinum/15">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-electric/35 bg-electric/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-electric">
                <ShieldCheck className="h-3.5 w-3.5 text-gold" />
                <span>{badgeText}</span>
              </span>
              <TextReveal
                text={heading}
                as="h2"
                className="mt-4 font-display text-3xl font-bold tracking-tight text-pure sm:text-4xl md:text-5xl"
              />
            </div>

            <a
              href={reg.verificationPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-gold/45 bg-gold/10 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-gold transition hover:bg-gold hover:text-space focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <span>Official Udyam Verification Portal</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <dl className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-pure/10 bg-space/65 p-5"
              >
                <dt className="text-xs uppercase tracking-widest text-platinum/65">
                  {item.label}
                </dt>
                <dd className="mt-2 font-display text-lg font-semibold text-pure">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>

          <p className="mt-7 rounded-2xl border border-platinum/10 bg-midnight/40 px-5 py-4 text-xs leading-relaxed text-platinum/75">
            {reg.complianceNote}
          </p>
        </div>
      </div>
    </section>
  );
}
