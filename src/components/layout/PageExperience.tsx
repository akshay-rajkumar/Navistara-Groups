"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion } from "framer-motion";
import { CinematicLoader } from "@/components/intro/CinematicLoader";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ScrollProgressBar } from "@/components/ui/ScrollProgressBar";
import { useMotionSettings } from "@/components/ui/MotionContext";
import { AboutSection } from "@/components/sections/AboutSection";
import { BusinessEcosystemSection } from "@/components/sections/BusinessEcosystemSection";
import Link from "next/link";
import { useSiteSettings } from "@/components/layout/SiteSettingsContext";

const InnovationSection = dynamic(
  () =>
    import("@/components/sections/InnovationSection").then(
      (mod) => mod.InnovationSection
    )
);
const VisionMissionSection = dynamic(
  () =>
    import("@/components/sections/VisionMissionSection").then(
      (mod) => mod.VisionMissionSection
    )
);
const RegistrationSection = dynamic(
  () =>
    import("@/components/sections/RegistrationSection").then(
      (mod) => mod.RegistrationSection
    )
);
const FounderSection = dynamic(
  () =>
    import("@/components/sections/FounderSection").then(
      (mod) => mod.FounderSection
    )
);
const RolesSection = dynamic(
  () =>
    import("@/components/sections/RolesSection").then(
      (mod) => mod.RolesSection
    )
);
const ContactSection = dynamic(
  () =>
    import("@/components/sections/ContactSection").then(
      (mod) => mod.ContactSection
    )
);
const CustomCmsSection = dynamic(
  () =>
    import("@/components/sections/CustomCmsSection").then(
      (mod) => mod.CustomCmsSection
    )
);
import {
  getDefaultSections,
  type SiteSection,
} from "@/lib/cms-types";
import {
  COMPANY_CONFIG,
  type BusinessDivision,
  type CompanyRole,
  type InnovationProject,
} from "@/config/company";

gsap.registerPlugin(ScrollTrigger);

const CinematicJourney = dynamic(
  () =>
    import("@/components/three/CinematicJourney").then(
      (mod) => mod.CinematicJourney
    ),
  {
    ssr: false,
    loading: () => (
      <div className="relative h-[520vh] w-full bg-space">
        <div className="sticky top-0 flex h-screen w-full items-center justify-center text-xs uppercase tracking-[0.25em] text-platinum/70">
          Loading Planetary Telemetry...
        </div>
      </div>
    ),
  }
);

interface PageExperienceProps {
  initialDivisions?: BusinessDivision[];
  initialProjects?: InnovationProject[];
  initialRoles?: CompanyRole[];
  initialSections?: SiteSection[];
  isAdminPreview?: boolean;
  realtimeStatus?: string;
}

export function PageExperience({
  initialDivisions = COMPANY_CONFIG.divisions,
  initialProjects = COMPANY_CONFIG.projects.items,
  initialRoles = COMPANY_CONFIG.roles,
  initialSections,
  isAdminPreview = false,
  realtimeStatus,
}: PageExperienceProps) {
  const settings = useSiteSettings();
  const sections =
    initialSections && initialSections.length > 0
      ? initialSections
      : getDefaultSections();
  const journeyEnabled =
    settings.homepage.showJourney &&
    sections.some((s) => s.sectionKey === "journey" && s.isEnabled);

  const [loaderDone, setLoaderDone] = useState(false);
  const [navVisible, setNavVisible] = useState(!journeyEnabled);
  const [focusedRoleId, setFocusedRoleId] = useState<string | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const { reducedMotion } = useMotionSettings();

  // Synchronize Lenis smooth scroll with GSAP ScrollTrigger
  useEffect(() => {
    if (reducedMotion || !journeyEnabled) {
      setNavVisible(true);
    }
    if (reducedMotion) {
      return;
    }

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reducedMotion, journeyEnabled]);

  const handlePhaseChange = useCallback(
    (progress: number) => {
      // Keep top navigation hidden until entering the corporate building doors
      if (reducedMotion || !journeyEnabled) {
        setNavVisible(true);
        return;
      }
      setNavVisible(progress >= 0.91);
    },
    [reducedMotion, journeyEnabled]
  );

  const jumpToSection = useCallback(
    (sectionId: string) => {
      const target = document.getElementById(sectionId);
      if (!target) return;
      if (lenisRef.current && !reducedMotion) {
        lenisRef.current.scrollTo(target, { duration: 1.4 });
      } else {
        target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
      }
    },
    [reducedMotion]
  );

  const handleSelectRole = useCallback(
    (roleId: string) => {
      setFocusedRoleId(roleId);
      requestAnimationFrame(() => {
        const target =
          document.getElementById(`role-${roleId}`) ??
          document.getElementById("roles");
        if (!target) return;
        if (lenisRef.current && !reducedMotion) {
          lenisRef.current.scrollTo(target, { offset: -96, duration: 1.4 });
        } else {
          target.scrollIntoView({
            behavior: reducedMotion ? "auto" : "smooth",
            block: "center",
          });
        }
      });
    },
    [reducedMotion]
  );

  return (
    <>
      {!loaderDone && <CinematicLoader onComplete={() => setLoaderDone(true)} />}

      <ScrollProgressBar />
      <Navbar visible={navVisible} onNavigate={jumpToSection} />

      <motion.main
        id="main-content"
        initial={reducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6 }}
        className="relative overflow-x-clip bg-space text-pure"
      >
        {sections.map((section) => {
          if (!section.isEnabled) return null;
          switch (section.sectionKey) {
            case "journey":
              if (!settings.homepage.showJourney) return null;
              return (
                <CinematicJourney
                  key={section.id}
                  roles={initialRoles}
                  sectionContent={section.content}
                  onPhaseChange={handlePhaseChange}
                  onJumpToSection={jumpToSection}
                  onSelectRole={handleSelectRole}
                />
              );
            case "about":
              return (
                <AboutSection
                  key={section.id}
                  sectionContent={section.content}
                />
              );
            case "ecosystem":
              return (
                <BusinessEcosystemSection
                  key={section.id}
                  divisions={initialDivisions}
                  sectionContent={section.content}
                />
              );
            case "innovation":
              return (
                <InnovationSection
                  key={section.id}
                  projects={initialProjects}
                  sectionContent={section.content}
                />
              );
            case "vision":
              return (
                <VisionMissionSection
                  key={section.id}
                  sectionContent={section.content}
                />
              );
            case "registration":
              return (
                <RegistrationSection
                  key={section.id}
                  sectionContent={section.content}
                />
              );
            case "founder":
              return (
                <FounderSection
                  key={section.id}
                  sectionContent={section.content}
                />
              );
            case "roles":
              return (
                <RolesSection
                  key={section.id}
                  roles={initialRoles}
                  realtimeStatus={realtimeStatus}
                  focusedRoleId={focusedRoleId}
                  onClearFocusedRole={() => setFocusedRoleId(null)}
                  sectionContent={section.content}
                />
              );
            case "contact":
              return (
                <ContactSection
                  key={section.id}
                  divisions={initialDivisions}
                  sectionContent={section.content}
                />
              );
            default:
              return <CustomCmsSection key={section.id} section={section} />;
          }
        })}
      </motion.main>

      {isAdminPreview && (
        <div className="fixed bottom-4 right-4 z-[90] flex items-center gap-3 rounded-full border border-gold/60 bg-space/90 px-4 py-2 text-xs text-gold shadow-2xl backdrop-blur-xl">
          <span className="h-2 w-2 rounded-full bg-gold animate-pulse" />
          <span className="font-semibold">Admin Draft Preview</span>
          <Link
            href="/admin"
            className="rounded-full bg-gold px-3 py-1 text-[11px] font-bold text-space hover:opacity-90"
          >
            Back to Console
          </Link>
        </div>
      )}

      <Footer />
    </>
  );
}
