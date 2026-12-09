"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

interface MotionSettings {
  reducedMotion: boolean;
  webglSupported: boolean;
  isMobile: boolean;
  isLowEnd: boolean;
  hasMounted: boolean;
}

const MotionContext = createContext<MotionSettings>({
  reducedMotion: false,
  webglSupported: true,
  isMobile: false,
  isLowEnd: false,
  hasMounted: false,
});

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [webglSupported, setWebglSupported] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isLowEnd, setIsLowEnd] = useState(false);
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);

    // Ensure full 3D experience is active by default (only OS reduced-motion overrides)
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) {
      setReducedMotion(true);
    }

    const onMediaChange = (e: MediaQueryListEvent) => {
      setReducedMotion(e.matches);
    };
    media.addEventListener("change", onMediaChange);

    // Viewport width & hardware capability check for adaptive DPR
    const checkViewport = () => setIsMobile(window.innerWidth < 768);
    checkViewport();
    window.addEventListener("resize", checkViewport, { passive: true });

    const nav = navigator as Navigator & { deviceMemory?: number };
    const cores = navigator.hardwareConcurrency ?? 8;
    const mem = nav.deviceMemory ?? 8;
    if (cores <= 4 || mem <= 4) {
      setIsLowEnd(true);
    }

    // Probe WebGL availability safely
    try {
      const canvas = document.createElement("canvas");
      const gl =
        canvas.getContext("webgl2") ||
        canvas.getContext("webgl") ||
        canvas.getContext("experimental-webgl");
      if (!gl) {
        setWebglSupported(false);
      }
    } catch {
      setWebglSupported(false);
    }

    return () => {
      media.removeEventListener("change", onMediaChange);
      window.removeEventListener("resize", checkViewport);
    };
  }, []);

  useEffect(() => {
    if (!hasMounted) return;
    document.documentElement.classList.toggle("reduced-motion", reducedMotion);
  }, [reducedMotion, hasMounted]);

  return (
    <MotionContext.Provider
      value={{
        reducedMotion,
        webglSupported,
        isMobile,
        isLowEnd,
        hasMounted,
      }}
    >
      {children}
    </MotionContext.Provider>
  );
}

export function useMotionSettings() {
  return useContext(MotionContext);
}
