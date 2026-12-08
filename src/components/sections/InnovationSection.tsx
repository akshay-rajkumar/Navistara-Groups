"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Layers, X } from "lucide-react";
import {
  COMPANY_CONFIG,
  type InnovationProject,
  type ProjectStatus,
} from "@/config/company";
import type { SectionContent } from "@/lib/cms-types";
import { TextReveal } from "@/components/ui/TextReveal";
import { TiltCard } from "@/components/ui/TiltCard";

const STATUS_STYLE: Record<ProjectStatus, string> = {
  Concept: "border-electric/40 bg-electric/15 text-[#9bc0ff]",
  "In Development": "border-gold/45 bg-gold/15 text-gold",
  Launched: "border-emerald-400/45 bg-emerald-400/15 text-emerald-300",
};

function resolveProjectRedirectUrl(
  raw?: string | null
): { href: string; external: boolean } | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return { href: trimmed, external: false };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return { href: trimmed, external: true };
    }
  } catch {
    // ignore malformed URL
  }
  return null;
}

export function InnovationSection({
  projects = COMPANY_CONFIG.projects.items,
  sectionContent,
}: {
  projects?: InnovationProject[];
  sectionContent?: SectionContent;
}) {
  const badgeText =
    sectionContent?.badgeText || "Innovation & Future Projects";
  const heading = sectionContent?.heading || COMPANY_CONFIG.projects.heading;
  const [selectedProject, setSelectedProject] =
    useState<InnovationProject | null>(null);
  const [filter, setFilter] = useState<"All" | ProjectStatus>("All");

  const filtered = projects.filter(
    (p) => filter === "All" || p.status === filter
  );

  return (
    <section
      id="innovation"
      aria-labelledby="innovation-heading"
      className="relative py-24 md:py-36 px-6 md:px-12"
    >
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-electric/35 bg-electric/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-electric">
              <Layers className="h-3.5 w-3.5" />
              <span>{badgeText}</span>
            </span>
            <TextReveal
              text={heading}
              as="h2"
              className="mt-5 font-display text-4xl font-bold tracking-tight text-pure sm:text-5xl md:text-6xl"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter projects by stage"
            className="flex flex-wrap gap-2"
          >
            {(["All", "Concept", "In Development", "Launched"] as const).map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab}
                  onClick={() => setFilter(tab)}
                  className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                    filter === tab
                      ? "bg-electric text-pure shadow-[0_0_20px_rgba(57,123,255,0.35)]"
                      : "border border-platinum/20 bg-midnight/40 text-platinum hover:border-electric/50"
                  }`}
                >
                  {tab}
                </button>
              )
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-12 glass-panel rounded-3xl p-10 text-center text-sm text-platinum">
            No initiatives are marked as <strong className="text-pure">{filter}</strong> yet. Initiatives transition to Launched only upon verified release.
          </div>
        ) : (
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {filtered.map((project) => (
              <TiltCard
                key={project.id}
                className="gradient-border-card p-7 md:p-8 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${
                        STATUS_STYLE[project.status]
                      }`}
                    >
                      {project.status}
                    </span>
                    <span className="text-xs font-mono text-platinum/65">
                      {project.division}
                    </span>
                  </div>

                  <h3 className="mt-5 font-display text-2xl font-bold text-pure sm:text-3xl">
                    {project.title}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-gold">
                    {project.subtitle}
                  </p>
                  <p className="mt-4 text-sm leading-relaxed text-platinum sm:text-base">
                    {project.summary}
                  </p>
                </div>

                <div className="mt-7 flex items-center justify-between border-t border-pure/10 pt-5">
                  <span className="text-xs text-platinum/70">
                    {project.timelineLabel}
                  </span>
                  {(() => {
                    const target = resolveProjectRedirectUrl(project.projectUrl);
                    const ctaClass =
                      "inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-electric transition hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric rounded px-2 py-1";
                    if (target && !target.external) {
                      return (
                        <Link href={target.href} className={ctaClass}>
                          <span>View Project</span>
                          <ArrowUpRight className="h-4 w-4" />
                        </Link>
                      );
                    }
                    if (target && target.external) {
                      return (
                        <a
                          href={target.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={ctaClass}
                        >
                          <span>View Project</span>
                          <ArrowUpRight className="h-4 w-4" />
                        </a>
                      );
                    }
                    return (
                      <button
                        type="button"
                        onClick={() => setSelectedProject(project)}
                        className={ctaClass}
                      >
                        <span>Explore Blueprint</span>
                        <ArrowUpRight className="h-4 w-4" />
                      </button>
                    );
                  })()}
                </div>
              </TiltCard>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Project Blueprint Modal */}
      {selectedProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-space/80 p-4 backdrop-blur-md"
          onClick={() => setSelectedProject(null)}
        >
          <div
            className="glass-panel-gold relative w-full max-w-xl rounded-3xl p-7 md:p-9 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close project details"
              onClick={() => setSelectedProject(null)}
              className="absolute right-5 top-5 rounded-full border border-platinum/20 p-2 text-platinum hover:border-gold hover:text-pure"
            >
              <X className="h-4 w-4" />
            </button>

            <span
              className={`inline-block rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${
                STATUS_STYLE[selectedProject.status]
              }`}
            >
              {selectedProject.status}
            </span>

            <h3
              id="project-modal-title"
              className="mt-4 font-display text-3xl font-bold text-pure"
            >
              {selectedProject.title}
            </h3>
            <p className="mt-1 text-sm text-gold">{selectedProject.subtitle}</p>
            <p className="mt-4 text-sm leading-relaxed text-platinum sm:text-base">
              {selectedProject.summary}
            </p>

            <div className="mt-6">
              <h4 className="text-xs font-semibold uppercase tracking-widest text-electric">
                Planned Objectives
              </h4>
              <ul className="mt-3 space-y-2.5 text-sm text-pure/90">
                {selectedProject.objectives.map((obj) => (
                  <li key={obj} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-7 flex items-center justify-between border-t border-pure/10 pt-4 text-xs text-platinum/70">
              <span>Division: {selectedProject.division}</span>
              <span>{selectedProject.timelineLabel}</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
