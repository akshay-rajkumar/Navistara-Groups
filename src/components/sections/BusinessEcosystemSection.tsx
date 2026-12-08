"use client";

import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  Building2,
  Compass,
  Cpu,
  Film,
  GraduationCap,
  Sparkles,
  Truck,
  Utensils,
} from "lucide-react";
import { COMPANY_CONFIG, type BusinessDivision } from "@/config/company";
import type { SectionContent } from "@/lib/cms-types";
import { TextReveal } from "@/components/ui/TextReveal";
import { TiltCard } from "@/components/ui/TiltCard";
import { useMotionSettings } from "@/components/ui/MotionContext";

gsap.registerPlugin(ScrollTrigger);

const ICON_MAP = {
  Cpu,
  Film,
  Utensils,
  Truck,
  GraduationCap,
  Building2,
  Compass,
  Sparkles,
};

function DivisionCard({ division }: { division: BusinessDivision }) {
  const Icon = ICON_MAP[division.iconName];

  return (
    <TiltCard className="gradient-border-card flex h-full w-full flex-col justify-between p-7 md:p-9">
      <div>
        <div className="flex items-start justify-between gap-4">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl border border-pure/15"
            style={{
              background: `linear-gradient(135deg, ${division.accentHex}28, rgba(5,5,8,0.85))`,
            }}
          >
            <Icon className="h-5 w-5" style={{ color: division.accentHex }} />
          </div>
          <span className="font-mono text-xs tracking-widest text-platinum/60">
            DIVISION {division.code}
          </span>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {division.classifications.map((tag) => (
            <span
              key={tag}
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                tag === "Active Services"
                  ? "border-electric/45 bg-electric/15 text-[#9ac0ff]"
                  : tag === "Registered Activity Area"
                  ? "border-gold/40 bg-gold/10 text-gold"
                  : "border-platinum/25 bg-pure/5 text-platinum"
              }`}
            >
              {tag}
            </span>
          ))}
        </div>

        <h3 className="mt-5 font-display text-2xl font-bold text-pure sm:text-3xl">
          {division.name}
        </h3>
        <p
          className="mt-2 font-display text-base font-medium"
          style={{ color: division.accentHex }}
        >
          “{division.tagline}”
        </p>

        <p className="mt-4 text-sm leading-relaxed text-platinum sm:text-base">
          {division.description}
        </p>
      </div>

      <div className="mt-6 border-t border-pure/10 pt-5">
        <ul className="space-y-2 text-xs text-platinum/85 sm:text-sm">
          {division.highlights.map((item) => (
            <li key={item} className="flex items-center gap-2">
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ backgroundColor: division.accentHex }}
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {division.disclaimer && (
          <p className="mt-4 rounded-xl border border-gold/25 bg-gold/5 px-3 py-2 text-[11px] leading-relaxed text-gold/90">
            {division.disclaimer}
          </p>
        )}
      </div>
    </TiltCard>
  );
}

export function BusinessEcosystemSection({
  divisions = COMPANY_CONFIG.divisions,
  sectionContent,
}: {
  divisions?: BusinessDivision[];
  sectionContent?: SectionContent;
}) {
  const badgeText = sectionContent?.badgeText || "Our Business Ecosystem";
  const heading =
    sectionContent?.heading || "Business Divisions. One Unified Vision.";
  const subheading =
    sectionContent?.subheading ||
    "Clearly distinguishing active capabilities, registered NIC activity areas, and future initiatives under development.";
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const { reducedMotion, isMobile } = useMotionSettings();
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (
      reducedMotion ||
      isMobile ||
      divisions.length === 0 ||
      !sectionRef.current ||
      !trackRef.current
    ) {
      return;
    }

    const ctx = gsap.context(() => {
      const track = trackRef.current!;
      const totalScroll = Math.max(0, track.scrollWidth - window.innerWidth + 96);

      gsap.to(track, {
        x: -totalScroll,
        ease: "none",
        scrollTrigger: {
          trigger: sectionRef.current,
          pin: true,
          scrub: 0.9,
          start: "top top",
          end: () => `+=${totalScroll}`,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const idx = Math.min(
              divisions.length - 1,
              Math.floor(self.progress * divisions.length)
            );
            setActiveIndex(idx);
          },
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion, isMobile, divisions.length]);

  const useGridLayout = reducedMotion || isMobile;

  return (
    <section
      ref={sectionRef}
      id="ecosystem"
      aria-labelledby="ecosystem-heading"
      className={`relative overflow-hidden bg-gradient-to-b from-space via-[#070b18] to-space ${
        useGridLayout ? "py-20 px-6" : "min-h-screen flex flex-col justify-center py-16"
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(57,123,255,0.12),transparent_45%),radial-gradient(circle_at_80%_75%,rgba(212,175,55,0.08),transparent_45%)]"
      />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-0 md:px-12">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-gold/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-gold">
              {badgeText}
            </span>
            <TextReveal
              text={heading}
              as="h2"
              className="mt-4 font-display text-3xl font-bold tracking-tight text-pure sm:text-5xl"
            />
          </div>
          <p className="max-w-md text-xs leading-relaxed text-platinum/75 sm:text-sm">
            {subheading}
          </p>
        </div>

        {!useGridLayout && divisions.length > 0 && (
          <div className="mt-6 flex items-center gap-2">
            {divisions.map((div, idx) => (
              <span
                key={div.id}
                className={`h-1 rounded-full transition-all duration-300 ${
                  idx === activeIndex ? "w-8 bg-gold" : "w-3 bg-pure/20"
                }`}
              />
            ))}
            <span className="ml-2 text-xs font-mono text-platinum/70">
              {String(activeIndex + 1).padStart(2, "0")} /{" "}
              {String(divisions.length).padStart(2, "0")}
            </span>
          </div>
        )}
      </div>

      {divisions.length === 0 ? (
        <div className="relative z-10 mx-auto mt-10 max-w-4xl glass-panel rounded-3xl p-10 text-center text-sm text-platinum">
          No published business division cards are currently available.
        </div>
      ) : useGridLayout ? (
        <div className="relative z-10 mx-auto mt-10 grid max-w-7xl gap-6 sm:grid-cols-2">
          {divisions.map((division) => (
            <DivisionCard key={division.id} division={division} />
          ))}
        </div>
      ) : (
        <div className="relative z-10 mt-10 w-full overflow-visible">
          <div
            ref={trackRef}
            className="flex gap-7 pl-12 pr-24 will-change-transform"
          >
            {divisions.map((division) => (
              <div
                key={division.id}
                className="w-[430px] shrink-0 lg:w-[460px]"
              >
                <DivisionCard division={division} />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
