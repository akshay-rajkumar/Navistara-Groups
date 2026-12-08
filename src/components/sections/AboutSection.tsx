"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import { COMPANY_CONFIG } from "@/config/company";
import type { SectionContent } from "@/lib/cms-types";
import { TextReveal } from "@/components/ui/TextReveal";
import { TiltCard } from "@/components/ui/TiltCard";
import { useMotionSettings } from "@/components/ui/MotionContext";

function AnimatedStatNumber({ target }: { target: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const { reducedMotion } = useMotionSettings();
  const [display, setDisplay] = useState(reducedMotion ? target : 0);

  useEffect(() => {
    if (reducedMotion) {
      setDisplay(target);
      return;
    }
    if (!inView) return;

    const start = target > 1000 ? target - 35 : 0;
    const duration = 1200;
    const startTime = performance.now();

    let rafId = 0;
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + (target - start) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, target, reducedMotion]);

  return (
    <span ref={ref} className="tabular-nums">
      {display}
    </span>
  );
}

export function AboutSection({
  sectionContent,
}: {
  sectionContent?: SectionContent;
}) {
  const { reducedMotion } = useMotionSettings();
  const badgeText = sectionContent?.badgeText || "About Navistara Groups";
  const heading = sectionContent?.heading || COMPANY_CONFIG.about.heading;
  const paragraphs =
    sectionContent?.paragraphs && sectionContent.paragraphs.length > 0
      ? sectionContent.paragraphs
      : COMPANY_CONFIG.about.paragraphs;
  const stats =
    sectionContent?.verifiedStats && sectionContent.verifiedStats.length > 0
      ? sectionContent.verifiedStats
      : COMPANY_CONFIG.about.verifiedStats;

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="relative overflow-hidden py-24 md:py-36 px-6 md:px-12"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-[520px] w-[760px] -translate-x-1/2 rounded-full bg-radial-electric opacity-70 blur-3xl"
      />

      <div className="relative z-10 mx-auto max-w-7xl">
        <div className="grid gap-14 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-electric/30 bg-electric/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-electric">
              {badgeText}
            </span>

            <TextReveal
              text={heading}
              as="h2"
              className="mt-6 font-display text-4xl font-bold tracking-tight text-pure sm:text-5xl md:text-6xl"
            />

            <div className="mt-8 space-y-6 text-base leading-relaxed text-platinum sm:text-lg">
              {paragraphs.map((paragraph, index) => (
                <motion.p
                  key={index}
                  initial={reducedMotion ? false : { opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.35 }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                >
                  {paragraph}
                </motion.p>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            {stats.map((stat, idx) => (
              <TiltCard
                key={stat.label}
                className="gradient-border-card p-6 md:p-7"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <div className="font-display text-4xl font-bold text-gradient-gold sm:text-5xl">
                    <AnimatedStatNumber target={stat.value} />
                  </div>
                  <span className="text-[11px] font-mono uppercase tracking-widest text-electric">
                    0{idx + 1} · Verified
                  </span>
                </div>
                <h3 className="mt-3 font-display text-lg font-semibold text-pure">
                  {stat.label}
                </h3>
                <p className="mt-1 text-sm text-platinum/75">{stat.detail}</p>
              </TiltCard>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
