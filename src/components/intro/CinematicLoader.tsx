"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { COMPANY_CONFIG } from "@/config/company";
import { NavistaraLogo } from "@/components/ui/NavistaraLogo";
import { useMotionSettings } from "@/components/ui/MotionContext";

const PRELOAD_ASSETS = [
  "/images/navistara-logo.webp",
  "/textures/earth-day.webp",
  "/textures/earth-night.webp",
  "/textures/earth-clouds.webp",
  "/textures/earth-normal.webp",
  "/textures/earth-specular.webp",
  "/models/navistara-campus.glb",
];

interface CinematicLoaderProps {
  onComplete: () => void;
}

export function CinematicLoader({ onComplete }: CinematicLoaderProps) {
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);
  const { reducedMotion } = useMotionSettings();

  useEffect(() => {
    let cancelled = false;

    async function preloadRealAssets() {
      const totalTasks = PRELOAD_ASSETS.length + 1; // +1 for fonts readiness
      let completed = 0;

      const bump = () => {
        if (cancelled) return;
        completed += 1;
        const pct = Math.min(100, Math.round((completed / totalTasks) * 100));
        setProgress(pct);
      };

      const fetchPromises = PRELOAD_ASSETS.map(async (url) => {
        try {
          const res = await fetch(url, { cache: "force-cache" });
          await res.arrayBuffer();
        } catch {
          // Do not stall loader if a single non-critical asset fails
        } finally {
          bump();
        }
      });

      const fontPromise =
        typeof document !== "undefined" && document.fonts
          ? document.fonts.ready.catch(() => undefined).finally(bump)
          : Promise.resolve().then(bump);

      await Promise.all([...fetchPromises, fontPromise]);

      if (!cancelled) {
        setProgress(100);
        setTimeout(() => {
          if (!cancelled) {
            setExiting(true);
            setTimeout(() => {
              if (!cancelled) onComplete();
            }, reducedMotion ? 80 : 650);
          }
        }, reducedMotion ? 50 : 280);
      }
    }

    preloadRealAssets();
    return () => {
      cancelled = true;
    };
  }, [onComplete, reducedMotion]);

  const handleSkip = () => {
    setExiting(true);
    setTimeout(onComplete, reducedMotion ? 40 : 420);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Navistara Groups experience"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-space px-6 transition-all duration-700 ${
        exiting ? "opacity-0 scale-105 pointer-events-none" : "opacity-100 scale-100"
      }`}
    >
      {/* Subtle radial glow & particles */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(57,123,255,0.16),transparent_55%),radial-gradient(circle_at_50%_50%,rgba(212,175,55,0.08),transparent_68%)]"
      />

      {/* Orbital Rings + Original Logo */}
      <div className="relative flex h-56 w-56 items-center justify-center sm:h-64 sm:w-64">
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full border border-electric/30 animate-spin-slow"
        >
          <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-electric shadow-[0_0_12px_#397BFF]" />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-4 rounded-full border border-gold/35 border-dashed animate-spin-reverse"
        >
          <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-gold shadow-[0_0_12px_#D4AF37]" />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-9 rounded-full border border-pure/10"
        />

        <NavistaraLogo size={118} priority glow />
      </div>

      {/* Loading Text & Real Asset Percentage */}
      <div className="relative z-10 mt-8 text-center">
        <p className="font-display text-lg font-medium tracking-wide text-pure sm:text-xl">
          {COMPANY_CONFIG.loader.text}
        </p>

        <div className="mx-auto mt-5 w-64">
          <div className="flex items-center justify-between text-xs font-mono text-platinum/75">
            <span>INITIALIZING ASSETS</span>
            <span className="text-gold">{progress}%</span>
          </div>
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-pure/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-electric via-[#7eb1ff] to-gold transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleSkip}
          className="mt-8 inline-flex items-center gap-2 rounded-full border border-platinum/20 bg-midnight/60 px-5 py-2 text-xs font-medium uppercase tracking-[0.18em] text-platinum transition hover:border-gold/60 hover:text-pure focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric"
        >
          <span>Skip Introduction</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
