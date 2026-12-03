"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Briefcase, Crown, Users } from "lucide-react";
import {
  COMPANY_CONFIG,
  type CompanyRole,
  type RoleCategory,
} from "@/config/company";
import { TextReveal } from "@/components/ui/TextReveal";
import { TiltCard } from "@/components/ui/TiltCard";
import { NavistaraLogo } from "@/components/ui/NavistaraLogo";

type RoleTab = "all" | RoleCategory;

interface RolesSectionProps {
  roles?: readonly CompanyRole[];
  standalone?: boolean;
  realtimeStatus?: string;
}

const ROLE_TABS: { id: RoleTab; label: string }[] = [
  { id: "all", label: "All Roles" },
  { id: "founder_ceo", label: "CEO & Founders" },
  { id: "employee", label: "Employees" },
];

function RoleCard({ role }: { role: CompanyRole }) {
  const isExecutive = role.category === "founder_ceo";

  return (
    <TiltCard className="gradient-border-card flex h-full flex-col overflow-hidden">
      {/* Portrait Area */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-midnight/70 border-b border-pure/10">
        {role.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={role.photoUrl}
            alt={`${role.name} — ${role.roleTitle}`}
            className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="relative flex h-full w-full flex-col items-center justify-center p-6 text-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle at 50% 45%, ${role.accentHex}24, transparent 68%)`,
              }}
            />
            <NavistaraLogo size={88} glow />
            <span className="mt-3 text-[10px] font-mono uppercase tracking-[0.22em] text-platinum/65">
              Portrait Managed via Admin
            </span>
          </div>
        )}

        <div className="absolute left-4 top-4">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-md ${
              isExecutive
                ? "border-gold/55 bg-space/80 text-gold"
                : "border-electric/50 bg-space/80 text-[#9bc0ff]"
            }`}
          >
            {isExecutive ? (
              <Crown className="h-3 w-3" />
            ) : (
              <Briefcase className="h-3 w-3" />
            )}
            <span>{isExecutive ? "CEO & Founders" : "Employee"}</span>
          </span>
        </div>
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col justify-between p-6 md:p-7">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-platinum/65">
              {role.department || "Navistara Groups"}
            </span>
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{
                backgroundColor: role.accentHex,
                boxShadow: `0 0 10px ${role.accentHex}`,
              }}
            />
          </div>

          <h3 className="mt-2 font-display text-2xl font-bold text-pure">
            {role.name}
          </h3>
          <p
            className="mt-1 font-display text-sm font-semibold"
            style={{ color: role.accentHex }}
          >
            {role.roleTitle}
          </p>

          <div className="mt-4 border-t border-pure/10 pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-platinum/55">
              Role in the Company
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-platinum/90">
              {role.responsibilities}
            </p>
          </div>
        </div>
      </div>
    </TiltCard>
  );
}

export function RolesSection({
  roles = COMPANY_CONFIG.roles,
  standalone = false,
  realtimeStatus,
}: RolesSectionProps) {
  const [activeTab, setActiveTab] = useState<RoleTab>("all");

  const counts = useMemo(
    () => ({
      all: roles.length,
      founder_ceo: roles.filter((r) => r.category === "founder_ceo").length,
      employee: roles.filter((r) => r.category === "employee").length,
    }),
    [roles]
  );

  const visibleRoles = useMemo(
    () =>
      activeTab === "all"
        ? roles
        : roles.filter((role) => role.category === activeTab),
    [roles, activeTab]
  );

  return (
    <section
      id="roles"
      aria-labelledby="roles-heading"
      className={`relative px-6 md:px-12 ${
        standalone ? "pt-32 pb-24" : "py-24 md:py-32"
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-12 mx-auto h-96 max-w-4xl rounded-full bg-[radial-gradient(circle,rgba(57,123,255,0.12),transparent_65%)] blur-3xl"
      />

      <div className="relative z-10 mx-auto max-w-7xl">
        {standalone && (
          <Link
            href="/"
            className="mb-8 inline-flex items-center gap-2 text-xs uppercase tracking-widest text-electric hover:text-gold transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>
        )}

        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-gold/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-gold">
                <Users className="h-3.5 w-3.5" />
                <span>Leadership & Company Roles</span>
              </span>
              {realtimeStatus === "live" && (
                <span
                  title="Connected to Neon Realtime"
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3 py-1 text-[10px] font-medium uppercase tracking-widest text-emerald-300"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Live Sync</span>
                </span>
              )}
            </div>

            {standalone ? (
              <h1
                id="roles-heading"
                className="mt-5 font-display text-4xl font-bold tracking-tight text-pure sm:text-5xl md:text-6xl"
              >
                People Building Navistara.
              </h1>
            ) : (
              <TextReveal
                text="People Building Navistara."
                as="h2"
                className="mt-5 font-display text-4xl font-bold tracking-tight text-pure sm:text-5xl md:text-6xl"
              />
            )}

            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-platinum sm:text-base">
              Explore our leadership team, founders, and operational members driving Navistara Groups across technology, media, and emerging ventures.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Role Category Tabs */}
            <div
              role="tablist"
              aria-label="Filter company roles"
              className="flex flex-wrap gap-2"
            >
              {ROLE_TABS.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-full px-4 py-2 text-xs font-semibold tracking-wider transition ${
                      selected
                        ? tab.id === "founder_ceo"
                          ? "bg-gold text-space shadow-[0_0_24px_rgba(212,175,55,0.35)]"
                          : "bg-electric text-pure shadow-[0_0_24px_rgba(57,123,255,0.35)]"
                        : "border border-platinum/20 bg-midnight/45 text-platinum hover:border-electric/50 hover:text-pure"
                    }`}
                  >
                    {tab.label} ({counts[tab.id]})
                  </button>
                );
              })}
            </div>

            {!standalone && (
              <Link
                href="/roles"
                className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-gold transition hover:bg-gold hover:text-space"
              >
                <span>Roles Page</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>

        {visibleRoles.length === 0 ? (
          <div className="mt-12 glass-panel rounded-3xl p-10 text-center text-sm text-platinum">
            {activeTab === "employee"
              ? "No employee profiles are published in this tab yet. Add team members in the Admin Console to display them here."
              : activeTab === "founder_ceo"
              ? "No CEO & Founder profiles are published yet."
              : "No company roles are published yet."}
          </div>
        ) : (
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleRoles.map((role) => (
              <RoleCard key={role.id} role={role} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
