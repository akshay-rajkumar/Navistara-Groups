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
import { InnovationSection } from "@/components/sections/InnovationSection";
import { VisionMissionSection } from "@/components/sections/VisionMissionSection";
import { RegistrationSection } from "@/components/sections/RegistrationSection";
import { FounderSection } from "@/components/sections/FounderSection";
import { RolesSection } from "@/components/sections/RolesSection";
import { ContactSection } from "@/components/sections/ContactSection";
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
  realtimeStatus?: string;
}

export function PageExperience({
  initialDivisions = COMPANY_CONFIG.divisions,
  initialProjects = COMPANY_CONFIG.projects.items,
  initialRoles = COMPANY_CONFIG.roles,
  realtimeStatus,
}: PageExperienceProps) {
  const [loaderDone, setLoaderDone] = useState(false);
  const [navVisible, setNavVisible] = useState(false);
  const lenisRef = useRef<Lenis | null>(null);
  const { reducedMotion } = useMotionSettings();

  // Synchronize Lenis smooth scroll with GSAP ScrollTrigger
  useEffect(() => {
    if (reducedMotion) {
      setNavVisible(true);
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
  }, [reducedMotion]);

  const handlePhaseChange = useCallback(
    (progress: number) => {
      // Keep top navigation hidden until entering the corporate building doors
      if (reducedMotion) {
        setNavVisible(true);
        return;
      }
      setNavVisible(progress >= 0.91);
    },
    [reducedMotion]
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
        className="relative bg-space text-pure"
      >
        <CinematicJourney
          roles={initialRoles}
          onPhaseChange={handlePhaseChange}
          onJumpToSection={jumpToSection}
        />

        <AboutSection />
        <BusinessEcosystemSection divisions={initialDivisions} />
        <InnovationSection projects={initialProjects} />
        <VisionMissionSection />
        <RegistrationSection />
        <FounderSection />
        <RolesSection roles={initialRoles} realtimeStatus={realtimeStatus} />
        <ContactSection divisions={initialDivisions} />
      </motion.main>

      <Footer />
    </>
  );
}
