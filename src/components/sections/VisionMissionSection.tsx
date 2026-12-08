"use client";

import React, { useState } from "react";
import { Compass, Orbit, Target } from "lucide-react";
import { COMPANY_CONFIG } from "@/config/company";
import type { SectionContent } from "@/lib/cms-types";
import { TextReveal } from "@/components/ui/TextReveal";
import { NavistaraLogo } from "@/components/ui/NavistaraLogo";
import { useMotionSettings } from "@/components/ui/MotionContext";

export function VisionMissionSection({
  sectionContent,
}: {
  sectionContent?: SectionContent;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const { reducedMotion } = useMotionSettings();
  const values =
    sectionContent?.values && sectionContent.values.length > 0
      ? sectionContent.values
      : COMPANY_CONFIG.visionMission.values;
  const safeIdx = activeIdx % values.length;
  const activeValue = values[safeIdx];
  const badgeText =
    sectionContent?.badgeText || "Vision, Mission & Core Values";
  const heading =
    sectionContent?.heading || "Guided by Purpose. Driven by Principles.";
  const visionText =
    sectionContent?.vision || COMPANY_CONFIG.visionMission.vision;
  const missionText =
    sectionContent?.mission || COMPANY_CONFIG.visionMission.mission;

  return (
    <section
      id="vision"
      aria-labelledby="vision-heading"
      className="relative overflow-hidden py-24 md:py-36 px-6 md:px-12 bg-gradient-to-b from-space via-midnight/40 to-space"
    >
      <div className="mx-auto max-w-7xl">
        <div className="text-center max-w-3xl mx-auto">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-gold/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-gold">
            <Orbit className="h-3.5 w-3.5" />
            <span>{badgeText}</span>
          </span>
          <TextReveal
            text={heading}
            as="h2"
            className="mt-5 font-display text-4xl font-bold tracking-tight text-pure sm:text-5xl"
          />
        </div>

        {/* Vision & Mission Dual Cards */}
        <div className="mt-14 grid gap-6 md:grid-cols-2">
          <div className="gradient-border-card p-8 md:p-10">
            <div className="flex items-center gap-3 text-electric">
              <Compass className="h-6 w-6" />
              <span className="text-xs font-semibold uppercase tracking-[0.22em]">
                Our Vision
              </span>
            </div>
            <p className="mt-5 font-display text-xl leading-relaxed text-pure sm:text-2xl">
              {visionText}
            </p>
          </div>

          <div className="gradient-border-card p-8 md:p-10">
            <div className="flex items-center gap-3 text-gold">
              <Target className="h-6 w-6" />
              <span className="text-xs font-semibold uppercase tracking-[0.22em]">
                Our Mission
              </span>
            </div>
            <p className="mt-5 font-display text-xl leading-relaxed text-pure sm:text-2xl">
              {missionText}
            </p>
          </div>
        </div>

        {/* Interconnected Orbital Core Values */}
        <div className="mt-16 grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 flex items-center justify-center">
            <div className="relative flex h-[340px] w-[340px] items-center justify-center sm:h-[420px] sm:w-[420px]">
              {/* Interconnected SVG Orbital Rings */}
              <svg
                aria-hidden="true"
                viewBox="0 0 400 400"
                className="absolute inset-0 h-full w-full"
              >
                <circle
                  cx="200"
                  cy="200"
                  r="158"
                  fill="none"
                  stroke="rgba(57,123,255,0.28)"
                  strokeWidth="1"
                  strokeDasharray="6 6"
                />
                <circle
                  cx="200"
                  cy="200"
                  r="105"
                  fill="none"
                  stroke="rgba(212,175,55,0.28)"
                  strokeWidth="1"
                />
                {values.map((val, idx) => {
                  const angle = (idx / values.length) * Math.PI * 2 - Math.PI / 2;
                  const x = 200 + Math.cos(angle) * 158;
                  const y = 200 + Math.sin(angle) * 158;
                  return (
                    <line
                      key={val.name}
                      x1="200"
                      y1="200"
                      x2={x}
                      y2={y}
                      stroke={
                        idx === activeIdx
                          ? "rgba(212,175,55,0.75)"
                          : "rgba(200,205,213,0.16)"
                      }
                      strokeWidth={idx === activeIdx ? "1.8" : "1"}
                    />
                  );
                })}
              </svg>

              {/* Center Logo Anchor */}
              <div
                className={`relative z-10 flex h-24 w-24 items-center justify-center rounded-full border border-gold/40 bg-space/90 shadow-[0_0_40px_rgba(57,123,255,0.22)] ${
                  reducedMotion ? "" : "transition-transform duration-500"
                }`}
              >
                <NavistaraLogo size={76} />
              </div>

              {/* 6 Orbital Value Nodes */}
              {values.map((val, idx) => {
                const angle = (idx / values.length) * Math.PI * 2 - Math.PI / 2;
                const radiusPct = 39.5;
                const leftPct = 50 + Math.cos(angle) * radiusPct;
                const topPct = 50 + Math.sin(angle) * radiusPct;
                const isActive = idx === activeIdx;

                return (
                  <button
                    key={val.name}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    onMouseEnter={() => setActiveIdx(idx)}
                    aria-pressed={isActive}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                    }}
                    className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border px-3.5 py-2 text-xs font-semibold tracking-wide transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric sm:px-4 sm:py-2 sm:text-sm ${
                      isActive
                        ? "scale-105 border-gold bg-midnight text-gold shadow-[0_0_25px_rgba(212,175,55,0.35)]"
                        : "border-platinum/25 bg-space/90 text-platinum hover:border-electric/60 hover:text-pure"
                    }`}
                  >
                    {val.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="glass-panel-gold rounded-3xl p-7 md:p-9">
              <span className="text-xs font-mono uppercase tracking-[0.22em] text-electric">
                Core Value 0{safeIdx + 1} / 0{values.length}
              </span>
              <h3 className="mt-3 font-display text-3xl font-bold text-gradient-gold">
                {activeValue.name}
              </h3>
              <p className="mt-4 text-base leading-relaxed text-pure/90">
                {activeValue.description}
              </p>

              <div className="mt-6 flex flex-wrap gap-2">
                {values.map((v, i) => (
                  <button
                    key={v.name}
                    type="button"
                    onClick={() => setActiveIdx(i)}
                    className={`rounded-full px-3 py-1 text-xs transition ${
                      i === activeIdx
                        ? "bg-gold text-space font-semibold"
                        : "border border-platinum/20 text-platinum/75 hover:border-pure/40"
                    }`}
                  >
                    {v.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
