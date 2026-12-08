"use client";

import React from "react";
import Image from "next/image";
import { Quote } from "lucide-react";
import { COMPANY_CONFIG } from "@/config/company";
import type { SectionContent } from "@/lib/cms-types";
import { TextReveal } from "@/components/ui/TextReveal";
import { NavistaraLogo } from "@/components/ui/NavistaraLogo";

export function FounderSection({
  sectionContent,
}: {
  sectionContent?: SectionContent;
}) {
  const badgeText = sectionContent?.badgeText || "Leadership Note";
  const heading = sectionContent?.heading || COMPANY_CONFIG.founder.heading;
  const founderName =
    sectionContent?.founder?.founderName || COMPANY_CONFIG.founder.founderName;
  const designation =
    sectionContent?.founder?.designation || COMPANY_CONFIG.founder.designation;
  const portraitPath =
    sectionContent?.founder?.portraitPath !== undefined
      ? sectionContent.founder.portraitPath
      : COMPANY_CONFIG.founder.portraitPath;
  const message =
    sectionContent?.founder?.message || COMPANY_CONFIG.founder.message;

  return (
    <section
      id="founder"
      aria-labelledby="founder-heading"
      className="relative py-24 md:py-32 px-6 md:px-12 bg-gradient-to-b from-space via-[#070d1f] to-space"
    >
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          {/* Portrait / Official Monogram Frame (No fake generated portrait) */}
          <div className="lg:col-span-5">
            <div className="gradient-border-card relative aspect-[4/5] w-full max-w-md mx-auto overflow-hidden p-8 flex flex-col items-center justify-center text-center">
              {portraitPath ? (
                portraitPath.startsWith("data:") ||
                portraitPath.startsWith("http") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={portraitPath}
                    alt={founderName}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <Image
                    src={portraitPath}
                    alt={founderName}
                    fill
                    className="object-cover"
                  />
                )
              ) : (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(212,175,55,0.14),transparent_62%)]"
                  />
                  <NavistaraLogo size={140} glow />
                  <p className="mt-7 font-display text-lg font-semibold text-pure">
                    {founderName}
                  </p>
                  <p className="mt-1 text-xs uppercase tracking-[0.24em] text-gold">
                    {designation}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Editorial Founder Statement */}
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-gold/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-gold">
              {badgeText}
            </span>

            <TextReveal
              text={heading}
              as="h2"
              className="mt-5 font-display text-3xl font-bold tracking-tight text-pure sm:text-5xl"
            />

            <div className="mt-8 relative pl-6 border-l-2 border-gold/60">
              <Quote
                aria-hidden="true"
                className="mb-3 h-7 w-7 text-gold/70"
              />
              <blockquote className="text-lg leading-relaxed text-platinum sm:text-xl">
                “{message}”
              </blockquote>
            </div>

            <div className="mt-8">
              <p className="font-display text-base font-semibold text-pure">
                {founderName}
              </p>
              <p className="text-xs uppercase tracking-[0.2em] text-electric">
                {designation}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
