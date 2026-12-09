"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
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

type DynamicDivision = BusinessDivision & {
  isPublished?: boolean;
  sortOrder?: number;
};

/**
 * Returns balanced container and card width classes so 1, 2, 3, or 4 cards
 * remain symmetrically centered with consistent proportions across screen widths.
 */
function getBalancedLayoutClasses(count: number): {
  containerClass: string;
  itemClass: string;
  compactCard: boolean;
} {
  if (count === 1) {
    return {
      containerClass: "mx-auto flex w-full max-w-[460px] justify-center",
      itemClass: "w-full",
      compactCard: false,
    };
  }
  if (count === 2) {
    return {
      containerClass:
        "mx-auto flex w-full max-w-[960px] flex-wrap items-stretch justify-center gap-6 md:gap-7",
      itemClass: "w-full sm:w-[calc(50%-0.75rem)] md:w-[calc(50%-0.875rem)]",
      compactCard: false,
    };
  }
  if (count === 3) {
    return {
      containerClass:
        "mx-auto flex w-full max-w-7xl flex-wrap items-stretch justify-center gap-6",
      itemClass:
        "w-full sm:w-[calc(50%-0.75rem)] lg:w-[calc(33.333%-1rem)] max-w-[430px]",
      compactCard: false,
    };
  }
  if (count === 4) {
    return {
      containerClass:
        "mx-auto flex w-full max-w-[1380px] flex-wrap items-stretch justify-center gap-5 xl:gap-6",
      itemClass:
        "w-full sm:w-[calc(50%-0.625rem)] xl:w-[calc(25%-1.125rem)] max-w-[450px] xl:max-w-none",
      compactCard: true,
    };
  }
  return {
    containerClass:
      "mx-auto flex w-full max-w-7xl flex-wrap items-stretch justify-center gap-6",
    itemClass:
      "w-full sm:w-[calc(50%-0.75rem)] lg:w-[calc(33.333%-1rem)] max-w-[430px]",
    compactCard: false,
  };
}

function DivisionCard({
  division,
  compact = false,
}: {
  division: DynamicDivision;
  compact?: boolean;
}) {
  const Icon = ICON_MAP[division.iconName] || Cpu;

  return (
    <TiltCard
      className={`gradient-border-card group flex h-full w-full flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:border-electric/45 ${
        compact ? "p-6 xl:p-7" : "p-7 md:p-8"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-pure/15 transition-transform duration-300 group-hover:scale-105"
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

        <h3
          className={`mt-5 font-display font-bold text-pure ${
            compact ? "text-xl xl:text-2xl" : "text-2xl sm:text-3xl"
          }`}
        >
          {division.name}
        </h3>
        <p
          className={`mt-2 font-display font-medium ${
            compact ? "text-sm xl:text-base" : "text-base"
          }`}
          style={{ color: division.accentHex }}
        >
          “{division.tagline}”
        </p>

        <p
          className={`mt-4 leading-relaxed text-platinum ${
            compact ? "text-xs xl:text-sm" : "text-sm sm:text-base"
          }`}
        >
          {division.description}
        </p>
      </div>

      <div className="mt-6 border-t border-pure/10 pt-5">
        <ul
          className={`space-y-2 text-platinum/85 ${
            compact ? "text-xs" : "text-xs sm:text-sm"
          }`}
        >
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
  const subheading = (sectionContent?.subheading || "").trim();

  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const mobileRailRef = useRef<HTMLDivElement>(null);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);

  const { reducedMotion, isMobile } = useMotionSettings();
  const [activeIndex, setActiveIndex] = useState(0);
  const [syncedDivisions, setSyncedDivisions] = useState<
    DynamicDivision[] | null
  >(null);

  // Reset optimistic sync override whenever parent Realtime/SSR props update
  useEffect(() => {
    setSyncedDivisions(null);
  }, [divisions]);

  // Instant multi-tab sync when Admin updates/adds/deletes/reorders division cards
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("navistara_cms_sync");
    const onMessage = async (event: MessageEvent) => {
      if (event.data !== "divisions") return;
      try {
        const res = await fetch("/api/cards", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          divisions?: DynamicDivision[];
        };
        if (Array.isArray(data.divisions)) {
          setSyncedDivisions(data.divisions);
        }
      } catch {
        // Ignore transient offline sync errors
      }
    };
    channel.addEventListener("message", onMessage);
    return () => {
      channel.removeEventListener("message", onMessage);
      channel.close();
    };
  }, []);

  // Only published, deduplicated, sortOrder-sorted cards participate in layout calculation
  const visibleDivisions = useMemo(() => {
    const source: DynamicDivision[] = syncedDivisions ?? divisions;
    const seen = new Set<string>();
    const filtered: DynamicDivision[] = [];
    for (const item of source) {
      if (!item || !item.id || seen.has(item.id)) continue;
      if (item.isPublished === false) continue;
      seen.add(item.id);
      filtered.push(item);
    }
    return filtered.sort((a, b) => {
      const sa = Number(a.sortOrder ?? 0);
      const sb = Number(b.sortOrder ?? 0);
      if (sa !== sb) return sa - sb;
      return a.id.localeCompare(b.id);
    });
  }, [divisions, syncedDivisions]);

  const count = visibleDivisions.length;
  const divisionsSignature = visibleDivisions
    .map((d) => `${d.id}:${d.sortOrder ?? ""}`)
    .join("|");

  // Engage horizontal scroll carousel ONLY when cards cannot comfortably fit without scrolling (5+ on desktop/laptop, or 5+ touch snap on mobile)
  const useDesktopCarousel = !reducedMotion && !isMobile && count >= 5;
  const useMobileSnapCarousel = !reducedMotion && isMobile && count >= 5;
  const useBalancedLayout = !useDesktopCarousel && !useMobileSnapCarousel;

  // Keep active indicator clamped if admin deletes cards
  useEffect(() => {
    setActiveIndex((prev) =>
      count === 0 ? 0 : Math.min(prev, count - 1)
    );
  }, [count]);

  // Adaptive GSAP horizontal ScrollTrigger ONLY for 5+ cards on Desktop/Laptop
  useEffect(() => {
    scrollTriggerRef.current = null;
    if (
      !useDesktopCarousel ||
      !sectionRef.current ||
      !trackRef.current
    ) {
      if (trackRef.current) {
        gsap.set(trackRef.current, { clearProps: "transform" });
      }
      return;
    }

    const ctx = gsap.context(() => {
      const track = trackRef.current!;
      gsap.set(track, { x: 0 });
      const totalScroll = Math.max(
        0,
        track.scrollWidth - window.innerWidth + 96
      );

      if (totalScroll <= 24) {
        return;
      }

      const tween = gsap.to(track, {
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
              count - 1,
              Math.floor(self.progress * count)
            );
            setActiveIndex(idx);
          },
        },
      });

      scrollTriggerRef.current = tween.scrollTrigger ?? null;
    }, sectionRef);

    const refreshId = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      cancelAnimationFrame(refreshId);
      scrollTriggerRef.current = null;
      ctx.revert();
    };
  }, [useDesktopCarousel, count, divisionsSignature]);

  const scrollToCardIndex = useCallback(
    (targetIdx: number) => {
      if (count === 0) return;
      const clamped = Math.max(0, Math.min(count - 1, targetIdx));
      setActiveIndex(clamped);

      if (useMobileSnapCarousel && mobileRailRef.current) {
        const child = mobileRailRef.current.children[clamped] as
          | HTMLElement
          | undefined;
        child?.scrollIntoView({
          behavior: reducedMotion ? "auto" : "smooth",
          inline: "center",
          block: "nearest",
        });
        return;
      }

      const st = scrollTriggerRef.current;
      if (st) {
        const progress = count > 1 ? clamped / (count - 1) : 0;
        const y = st.start + (st.end - st.start) * progress;
        window.scrollTo({
          top: y,
          behavior: reducedMotion ? "auto" : "smooth",
        });
      }
    },
    [count, useMobileSnapCarousel, reducedMotion]
  );

  const handleMobileRailScroll = useCallback(() => {
    const rail = mobileRailRef.current;
    if (!rail || count <= 1) return;
    const maxScroll = rail.scrollWidth - rail.clientWidth;
    if (maxScroll <= 0) return;
    const ratio = rail.scrollLeft / maxScroll;
    const idx = Math.min(count - 1, Math.round(ratio * (count - 1)));
    setActiveIndex(idx);
  }, [count]);

  const balancedLayout = getBalancedLayoutClasses(count);

  return (
    <section
      ref={sectionRef}
      id="ecosystem"
      aria-labelledby="ecosystem-heading"
      data-card-count={count}
      data-layout-mode={
        useDesktopCarousel
          ? "desktop-carousel"
          : useMobileSnapCarousel
          ? "mobile-carousel"
          : "balanced-grid"
      }
      className={`relative overflow-hidden bg-gradient-to-b from-space via-[#070b18] to-space ${
        useDesktopCarousel
          ? "min-h-screen flex flex-col justify-center py-16"
          : "py-20 md:py-28 px-5 sm:px-8 md:px-12"
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(57,123,255,0.12),transparent_45%),radial-gradient(circle_at_80%_75%,rgba(212,175,55,0.08),transparent_45%)]"
      />

      <div
        className={`relative z-10 mx-auto w-full max-w-7xl ${
          useDesktopCarousel ? "px-6 md:px-12" : ""
        }`}
      >
        <div
          className={`flex flex-col gap-4 ${
            subheading ? "justify-between md:flex-row md:items-end" : ""
          } ${
            !subheading && useBalancedLayout && count > 0 && count <= 2
              ? "items-center text-center"
              : count > 0 && count <= 2 && useBalancedLayout
              ? "text-center md:text-left"
              : ""
          }`}
        >
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-gold/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-gold">
              {badgeText}
            </span>
            <div id="ecosystem-heading">
              <TextReveal
                text={heading}
                as="h2"
                className="mt-4 font-display text-3xl font-bold tracking-tight text-pure sm:text-5xl"
              />
            </div>
          </div>
          {subheading && (
            <p className="max-w-md text-xs leading-relaxed text-platinum/75 sm:text-sm mx-auto md:mx-0">
              {subheading}
            </p>
          )}
        </div>

        {/* Dynamic Carousel Progress & Prev/Next Controls (Shown only when scrolling mode is active: 5+ cards) */}
        {(useDesktopCarousel || useMobileSnapCarousel) && count > 0 && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {visibleDivisions.map((div, idx) => (
                <button
                  key={div.id}
                  type="button"
                  aria-label={`Jump to ${div.name}`}
                  onClick={() => scrollToCardIndex(idx)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    idx === activeIndex
                      ? "w-8 bg-gold"
                      : "w-3 bg-pure/20 hover:bg-pure/40"
                  }`}
                />
              ))}
              <span className="ml-2 text-xs font-mono text-platinum/70">
                {String(activeIndex + 1).padStart(2, "0")} /{" "}
                {String(count).padStart(2, "0")}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous division card"
                onClick={() => scrollToCardIndex(activeIndex - 1)}
                disabled={activeIndex === 0}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-pure/15 bg-space/70 text-platinum transition hover:border-gold/50 hover:text-gold disabled:opacity-35 disabled:pointer-events-none"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next division card"
                onClick={() => scrollToCardIndex(activeIndex + 1)}
                disabled={activeIndex >= count - 1}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-pure/15 bg-space/70 text-platinum transition hover:border-gold/50 hover:text-gold disabled:opacity-35 disabled:pointer-events-none"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Dynamic Cards Body */}
      {count === 0 ? (
        <div className="relative z-10 mx-auto mt-10 max-w-2xl glass-panel rounded-3xl p-10 text-center text-sm text-platinum">
          No published business division cards are currently available.
        </div>
      ) : useDesktopCarousel ? (
        <div className="relative z-10 mt-10 w-full overflow-visible">
          <div
            ref={trackRef}
            className="flex gap-7 pl-12 pr-24 will-change-transform"
          >
            {visibleDivisions.map((division, idx) => (
              <motion.div
                key={division.id}
                layout={!reducedMotion}
                initial={reducedMotion ? false : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.45,
                  delay: Math.min(idx * 0.05, 0.25),
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="w-[430px] shrink-0 lg:w-[460px]"
              >
                <DivisionCard division={division} />
              </motion.div>
            ))}
          </div>
        </div>
      ) : useMobileSnapCarousel ? (
        <div className="relative z-10 mt-8 w-full">
          <div
            ref={mobileRailRef}
            onScroll={handleMobileRailScroll}
            className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {visibleDivisions.map((division, idx) => (
              <motion.div
                key={division.id}
                initial={reducedMotion ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.4,
                  delay: Math.min(idx * 0.04, 0.2),
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="w-[86vw] max-w-[380px] shrink-0 snap-center"
              >
                <DivisionCard division={division} />
              </motion.div>
            ))}
          </div>
        </div>
      ) : (
        <div className="relative z-10 mt-10 w-full">
          <div
            data-testid="ecosystem-balanced-container"
            className={balancedLayout.containerClass}
          >
            <AnimatePresence mode="popLayout">
              {visibleDivisions.map((division, idx) => (
                <motion.div
                  key={division.id}
                  layout={!reducedMotion}
                  initial={
                    reducedMotion
                      ? false
                      : { opacity: 0, y: 22, scale: 0.98 }
                  }
                  exit={
                    reducedMotion ? undefined : { opacity: 0, scale: 0.94 }
                  }
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.45,
                    delay: Math.min(idx * 0.06, 0.24),
                    ease: [0.22, 1, 0.36, 1],
                    layout: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
                  }}
                  data-division-card={division.id}
                  className={balancedLayout.itemClass}
                >
                  <DivisionCard
                    division={division}
                    compact={balancedLayout.compactCard}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}
    </section>
  );
}
