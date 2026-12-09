"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarCheck,
  Check,
  Copy,
  ExternalLink,
  Layers,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { COMPANY_CONFIG } from "@/config/company";
import type { SectionContent } from "@/lib/cms-types";
import { NavistaraLogo } from "@/components/ui/NavistaraLogo";
import { useSiteSettings } from "@/components/layout/SiteSettingsContext";
import { useMotionSettings } from "@/components/ui/MotionContext";
import { TextReveal } from "@/components/ui/TextReveal";

const OFFICIAL_UDYAM_PORTAL_URL =
  "https://udyamregistration.gov.in/Udyam_Verify.aspx";

function resolveSafeVerificationUrl(url: string | undefined): string {
  const trimmed = (url || "").trim();
  if (!trimmed) return OFFICIAL_UDYAM_PORTAL_URL;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === "https:" &&
      parsed.hostname.toLowerCase().endsWith("udyamregistration.gov.in")
    ) {
      return parsed.toString();
    }
  } catch {
    // Fallback to verified official Government of India portal URL
  }
  return OFFICIAL_UDYAM_PORTAL_URL;
}

/**
 * Copies text to clipboard with an accessible fallback for restricted browser contexts.
 */
async function copyTextToClipboard(value: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  textarea.style.pointerEvents = "none";
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(textarea);
  return ok;
}

export function RegistrationSection({
  sectionContent,
}: {
  sectionContent?: SectionContent;
}) {
  const settings = useSiteSettings();
  const { reducedMotion } = useMotionSettings();
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">(
    "idle"
  );
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const rawReg = sectionContent?.registration;
  const reg = {
    enterpriseName:
      rawReg?.enterpriseName || COMPANY_CONFIG.registration.enterpriseName,
    udyamRegistrationNumber:
      rawReg?.udyamRegistrationNumber ||
      COMPANY_CONFIG.registration.udyamRegistrationNumber,
    classification:
      rawReg?.classification || COMPANY_CONFIG.registration.classification,
    majorActivity:
      rawReg?.majorActivity || COMPANY_CONFIG.registration.majorActivity,
    enterpriseRegistrationDate:
      rawReg?.enterpriseRegistrationDate ||
      COMPANY_CONFIG.registration.enterpriseRegistrationDate,
    udyamRegistrationDate:
      rawReg?.udyamRegistrationDate ||
      COMPANY_CONFIG.registration.udyamRegistrationDate,
    registeredLocation:
      rawReg?.registeredLocation ||
      COMPANY_CONFIG.registration.registeredLocation,
    verificationPortalUrl: resolveSafeVerificationUrl(
      rawReg?.verificationPortalUrl ||
        COMPANY_CONFIG.registration.verificationPortalUrl
    ),
  };

  const badgeText = sectionContent?.badgeText || "Corporate Registration";
  const heading =
    sectionContent?.heading || "Verified Enterprise Foundations";

  const businessInfoItems = [
    {
      label: "Enterprise Name",
      value: reg.enterpriseName,
      icon: Building2,
      accent: "text-gold",
    },
    {
      label: "Enterprise Classification",
      value: reg.classification,
      icon: Layers,
      accent: "text-electric",
    },
    {
      label: "Major Activity",
      value: reg.majorActivity,
      icon: Briefcase,
      accent: "text-gold",
    },
    {
      label: "Enterprise Registration Date",
      value: reg.enterpriseRegistrationDate,
      icon: CalendarCheck,
      accent: "text-electric",
    },
    {
      label: "Udyam Registration Date",
      value: reg.udyamRegistrationDate,
      icon: BadgeCheck,
      accent: "text-gold",
    },
    {
      label: "Registered Location",
      value: reg.registeredLocation,
      icon: MapPin,
      accent: "text-electric",
    },
  ];

  async function handleCopyNumber() {
    const copied = await copyTextToClipboard(reg.udyamRegistrationNumber);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    setCopyStatus(copied ? "copied" : "error");
    copyTimerRef.current = setTimeout(() => {
      setCopyStatus("idle");
    }, 2600);
  }

  return (
    <section
      id="registration"
      aria-labelledby="registration-heading"
      className="relative overflow-hidden py-24 md:py-32 px-4 sm:px-6 md:px-12"
    >
      {/* Subtle section ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[420px] w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-tr from-electric/10 via-gold/8 to-transparent blur-3xl"
      />

      <div className="mx-auto max-w-5xl">
        {/* Section Title Header */}
        <div className="mb-10 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-electric/35 bg-electric/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-electric">
            <ShieldCheck className="h-3.5 w-3.5 text-gold" />
            <span>{badgeText}</span>
          </span>
          <div id="registration-heading">
            <TextReveal
              text={heading}
              as="h2"
              className="mt-4 font-display text-3xl font-bold tracking-tight text-pure sm:text-4xl md:text-5xl"
            />
          </div>
        </div>

        {/* Premium Business Registration Card */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-[2rem] border border-pure/15 bg-gradient-to-b from-[#0b1122]/95 via-[#070b17]/95 to-[#050811]/98 p-5 sm:p-8 md:p-10 shadow-[0_28px_90px_-24px_rgba(3,6,18,0.95),0_0_55px_-28px_rgba(57,123,255,0.3)] backdrop-blur-2xl transition-colors duration-300 hover:border-pure/25"
        >
          {/* Top Metallic Shimmer Hairline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-gold/65 to-transparent"
          />

          {/* Subtle Corner Glows */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-gold/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-electric/10 blur-3xl"
          />

          {/* 1. TOP: Company Branding & Official Business Profile */}
          <div className="relative flex flex-col gap-4 border-b border-pure/10 pb-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative inline-flex max-w-full items-center gap-3.5 rounded-2xl border border-gold/20 bg-gradient-to-r from-gold/12 via-electric/8 to-transparent px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
              <div className="relative shrink-0 rounded-full ring-1 ring-gold/40 p-0.5 bg-space/80">
                <NavistaraLogo
                  size={44}
                  glow
                  src={settings.logoUrl}
                />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-gold">
                  Official Business Profile
                </p>
                <h3 className="mt-0.5 truncate font-display text-lg font-bold tracking-[0.12em] text-pure sm:text-xl">
                  {reg.enterpriseName}
                </h3>
              </div>
            </div>

            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-electric/30 bg-electric/10 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a9c6ff]">
              <ShieldCheck className="h-3.5 w-3.5 text-gold" />
              <span>Enterprise Registration</span>
            </div>
          </div>

          {/* 2. MIDDLE: Udyam Registration Number Spotlight & Actions */}
          <div className="group relative my-7 rounded-2xl border border-gold/30 bg-gradient-to-br from-space/90 via-[#0b1328]/85 to-space/95 px-4 py-7 sm:px-8 sm:py-9 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_12px_40px_-20px_rgba(212,175,55,0.28)] transition-all duration-300 hover:border-gold/55 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_16px_50px_-18px_rgba(212,175,55,0.38)]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-gold">
              UDYAM REGISTRATION NUMBER
            </p>

            <p
              data-testid="udyam-registration-number"
              className="mt-3 break-words font-mono text-xl font-extrabold tracking-[0.06em] text-pure drop-shadow-[0_2px_18px_rgba(255,255,255,0.14)] sm:text-3xl sm:tracking-[0.1em] md:text-[2.5rem] md:leading-tight"
            >
              {reg.udyamRegistrationNumber}
            </p>

            {/* Primary Controls: Copy Number + Verify Registration */}
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleCopyNumber}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-platinum/25 bg-pure/5 px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-pure transition-all duration-200 hover:border-gold/60 hover:bg-gold/15 hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                {copyStatus === "copied" ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" />
                    <span className="text-emerald-300">Copied Number</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-gold" />
                    <span>Copy Number</span>
                  </>
                )}
              </button>

              <a
                href={reg.verificationPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-gold/60 bg-gradient-to-r from-gold to-[#e6c45a] px-7 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-space shadow-[0_8px_28px_-8px_rgba(212,175,55,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-6px_rgba(212,175,55,0.85)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>VERIFY REGISTRATION</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            {/* Live Copy Success Notification */}
            <div
              role="status"
              aria-live="polite"
              className="mt-3 min-h-[24px] flex items-center justify-center"
            >
              {copyStatus === "copied" ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-1 text-xs font-medium text-emerald-300">
                  <Check className="h-3.5 w-3.5" />
                  <span>
                    {reg.udyamRegistrationNumber} copied to clipboard
                  </span>
                </span>
              ) : copyStatus === "error" ? (
                <span className="text-xs text-amber-300">
                  Copy unavailable — please copy manually above.
                </span>
              ) : (
                <span className="text-[11px] text-platinum/55">
                  Independently verify on the official Government of India MSME Udyam portal
                </span>
              )}
            </div>
          </div>

          {/* 3. BOTTOM: Essential Business Information Grid */}
          <dl className="relative grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {businessInfoItems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="group/item min-w-0 rounded-2xl border border-pure/10 bg-space/70 p-4 sm:p-5 transition-all duration-200 hover:border-electric/40 hover:bg-[#0d152b]/85"
                >
                  <dt className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-platinum/65">
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${item.accent}`} />
                    <span className="truncate">{item.label}</span>
                  </dt>
                  <dd className="mt-2.5 break-words font-display text-base font-semibold leading-snug text-pure sm:text-[17px]">
                    {item.value}
                  </dd>
                </div>
              );
            })}
          </dl>
        </motion.div>
      </div>
    </section>
  );
}
