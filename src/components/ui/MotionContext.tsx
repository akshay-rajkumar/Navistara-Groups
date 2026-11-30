"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

interface MotionSettings {
  reducedMotion: boolean;
  setReducedMotion: (value: boolean) => void;
  webglSupported: boolean;
  isMobile: boolean;
  hasMounted: boolean;
}

const MotionContext = createContext<MotionSettings>({
  reducedMotion: false,
  setReducedMotion: () => {},
  webglSupported: true,
  isMobile: false,
  hasMounted: false,
});

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [webglSupported, setWebglSupported] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);

    // Check OS reduced-motion preference
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const savedPref = window.localStorage.getItem("navistara-reduced-motion");
    if (savedPref !== null) {
      setReducedMotion(savedPref === "true");
    } else if (media.matches) {
      setReducedMotion(true);
    }

    const onMediaChange = (e: MediaQueryListEvent) => {
      if (window.localStorage.getItem("navistara-reduced-motion") === null) {
        setReducedMotion(e.matches);
      }
    };
    media.addEventListener("change", onMediaChange);

    // Viewport width check
    const checkViewport = () => setIsMobile(window.innerWidth < 768);
    checkViewport();
    window.addEventListener("resize", checkViewport);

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

  const updateReducedMotion = (val: boolean) => {
    setReducedMotion(val);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("navistara-reduced-motion", String(val));
    }
  };

  useEffect(() => {
    if (!hasMounted) return;
    document.documentElement.classList.toggle("reduced-motion", reducedMotion);
  }, [reducedMotion, hasMounted]);

  return (
    <MotionContext.Provider
      value={{
        reducedMotion,
        setReducedMotion: updateReducedMotion,
        webglSupported,
        isMobile,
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
