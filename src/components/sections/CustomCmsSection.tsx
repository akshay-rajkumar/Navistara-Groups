"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import type { SiteSection } from "@/lib/cms-types";
import { TextReveal } from "@/components/ui/TextReveal";
import { TiltCard } from "@/components/ui/TiltCard";

export function CustomCmsSection({ section }: { section: SiteSection }) {
  const { content, sectionType, sectionKey } = section;
  const slides = content.slides ?? content.cards ?? [];
  const [slideIdx, setSlideIdx] = useState(0);

  const renderButtons = () =>
    content.buttons && content.buttons.length > 0 ? (
      <div className="mt-7 flex flex-wrap gap-3">
        {content.buttons.map((btn, idx) => (
          <Link
            key={`${btn.label}-${idx}`}
            href={btn.href || "#"}
            className={`inline-flex items-center justify-center rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-wider transition ${
              btn.variant === "gold"
                ? "bg-gold text-space hover:shadow-[0_0_24px_rgba(212,175,55,0.4)]"
                : btn.variant === "secondary"
                ? "border border-platinum/25 bg-midnight/60 text-pure hover:border-electric"
                : "bg-electric text-pure hover:bg-[#4e8aff]"
            }`}
          >
            {btn.label}
          </Link>
        ))}
      </div>
    ) : null;

  return (
    <section
      id={sectionKey}
      className="relative py-20 md:py-28 px-6 md:px-12"
    >
      <div className="mx-auto max-w-7xl">
        {sectionType === "banner" || sectionType === "cta" ? (
          <div className="glass-panel-gold relative overflow-hidden rounded-3xl p-8 md:p-14">
            {content.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={content.imageUrl}
                alt={content.heading || section.title}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
              />
            )}
            <div className="relative z-10 max-w-3xl">
              {content.badgeText && (
                <span className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-gold/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-gold">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{content.badgeText}</span>
                </span>
              )}
              {content.heading && (
                <TextReveal
                  text={content.heading}
                  as="h2"
                  className="mt-5 font-display text-3xl font-bold tracking-tight text-pure sm:text-5xl"
                />
              )}
              {content.subheading && (
                <p className="mt-4 text-base leading-relaxed text-platinum sm:text-lg">
                  {content.subheading}
                </p>
              )}
              {content.paragraphs?.map((p, idx) => (
                <p
                  key={idx}
                  className="mt-3 text-sm leading-relaxed text-platinum/85 sm:text-base"
                >
                  {p}
                </p>
              ))}
              {renderButtons()}
            </div>
          </div>
        ) : sectionType === "slider" && slides.length > 0 ? (
          <div className="glass-panel rounded-3xl p-8 md:p-12">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                {content.badgeText && (
                  <span className="inline-flex items-center gap-2 rounded-full border border-electric/35 bg-electric/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-electric">
                    <span>{content.badgeText}</span>
                  </span>
                )}
                {content.heading && (
                  <h2 className="mt-4 font-display text-3xl font-bold text-pure sm:text-4xl">
                    {content.heading}
                  </h2>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous slide"
                  onClick={() =>
                    setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length)
                  }
                  className="rounded-full border border-platinum/20 p-2.5 text-platinum hover:border-gold hover:text-gold transition"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-xs font-mono text-platinum/75 px-2">
                  {slideIdx + 1} / {slides.length}
                </span>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={() => setSlideIdx((prev) => (prev + 1) % slides.length)}
                  className="rounded-full border border-platinum/20 p-2.5 text-platinum hover:border-gold hover:text-gold transition"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {(() => {
              const active = slides[slideIdx % slides.length];
              return (
                <div className="mt-8 grid gap-8 md:grid-cols-12 md:items-center">
                  {active.imageUrl && (
                    <div className="md:col-span-6 overflow-hidden rounded-2xl border border-pure/10 aspect-[16/10] bg-midnight">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={active.imageUrl}
                        alt={active.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                  <div className={active.imageUrl ? "md:col-span-6" : "md:col-span-12"}>
                    {active.badge && (
                      <span className="text-xs font-mono uppercase tracking-widest text-gold">
                        {active.badge}
                      </span>
                    )}
                    <h3 className="mt-2 font-display text-2xl font-bold text-pure sm:text-3xl">
                      {active.title}
                    </h3>
                    {active.subtitle && (
                      <p className="mt-1 text-sm font-medium text-electric">
                        {active.subtitle}
                      </p>
                    )}
                    <p className="mt-4 text-sm leading-relaxed text-platinum sm:text-base">
                      {active.description}
                    </p>
                    {active.href && (
                      <Link
                        href={active.href}
                        className="mt-6 inline-flex items-center gap-2 rounded-full bg-electric px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-pure hover:bg-[#4e8aff] transition"
                      >
                        Explore →
                      </Link>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        ) : sectionType === "media" ? (
          <div className="glass-panel rounded-3xl p-8 md:p-12">
            {content.badgeText && (
              <span className="inline-flex items-center gap-2 rounded-full border border-electric/35 bg-electric/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-electric">
                {content.badgeText}
              </span>
            )}
            {content.heading && (
              <h2 className="mt-4 font-display text-3xl font-bold text-pure sm:text-4xl">
                {content.heading}
              </h2>
            )}
            {content.subheading && (
              <p className="mt-3 max-w-3xl text-sm text-platinum sm:text-base">
                {content.subheading}
              </p>
            )}
            <div className="mt-8 overflow-hidden rounded-2xl border border-pure/10 bg-midnight">
              {content.videoUrl ? (
                <video
                  src={content.videoUrl}
                  controls
                  className="max-h-[540px] w-full object-cover"
                />
              ) : content.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={content.imageUrl}
                  alt={content.heading || section.title}
                  className="max-h-[540px] w-full object-cover"
                />
              ) : null}
            </div>
            {renderButtons()}
          </div>
        ) : (
          <div>
            {content.badgeText && (
              <span className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-gold/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-gold">
                {content.badgeText}
              </span>
            )}
            {content.heading && (
              <TextReveal
                text={content.heading}
                as="h2"
                className="mt-4 font-display text-3xl font-bold tracking-tight text-pure sm:text-5xl"
              />
            )}
            {content.subheading && (
              <p className="mt-3 max-w-3xl text-base text-platinum sm:text-lg">
                {content.subheading}
              </p>
            )}
            {content.paragraphs && content.paragraphs.length > 0 && (
              <div className="mt-6 space-y-4 max-w-4xl text-sm leading-relaxed text-platinum sm:text-base">
                {content.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            )}
            {content.cards && content.cards.length > 0 && (
              <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {content.cards.map((card, idx) => (
                  <TiltCard
                    key={card.id || idx}
                    className="gradient-border-card flex h-full flex-col overflow-hidden"
                  >
                    {card.imageUrl && (
                      <div className="aspect-[16/10] w-full overflow-hidden bg-midnight border-b border-pure/10">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={card.imageUrl}
                          alt={card.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        {card.badge && (
                          <span className="text-[10px] font-mono uppercase tracking-widest text-gold">
                            {card.badge}
                          </span>
                        )}
                        <h3 className="mt-2 font-display text-xl font-bold text-pure">
                          {card.title}
                        </h3>
                        {card.subtitle && (
                          <p className="mt-1 text-xs font-medium text-electric">
                            {card.subtitle}
                          </p>
                        )}
                        <p className="mt-3 text-sm leading-relaxed text-platinum/85">
                          {card.description}
                        </p>
                      </div>
                      {card.href && (
                        <Link
                          href={card.href}
                          className="mt-5 inline-flex items-center text-xs font-semibold uppercase tracking-wider text-gold hover:text-pure transition"
                        >
                          Learn More →
                        </Link>
                      )}
                    </div>
                  </TiltCard>
                ))}
              </div>
            )}
            {renderButtons()}
          </div>
        )}
      </div>
    </section>
  );
}
