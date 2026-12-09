"use client";

import { useEffect, useRef } from "react";
import { useMotionSettings } from "./MotionContext";

export function CursorGlow() {
  const { reducedMotion, isMobile, hasMounted } = useMotionSettings();
  const outerRef = useRef<HTMLDivElement>(null);
  const orbRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hasMounted || reducedMotion || isMobile) return;

    let rafId = 0;
    let lastX = -400;
    let lastY = -400;
    let isVisible = false;

    const paint = () => {
      rafId = 0;
      if (orbRef.current) {
        orbRef.current.style.transform = `translate3d(${lastX - 210}px, ${lastY - 210}px, 0)`;
      }
      if (outerRef.current && !isVisible) {
        isVisible = true;
        outerRef.current.style.opacity = "1";
      }
    };

    const onMove = (e: MouseEvent) => {
      lastX = e.clientX;
      lastY = e.clientY;
      if (!rafId) rafId = requestAnimationFrame(paint);
    };

    const onLeave = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      isVisible = false;
      if (outerRef.current) outerRef.current.style.opacity = "0";
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [hasMounted, reducedMotion, isMobile]);

  if (!hasMounted || reducedMotion || isMobile) return null;

  return (
    <div
      ref={outerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 transition-opacity duration-500"
      style={{ opacity: 0 }}
    >
      <div
        ref={orbRef}
        className="absolute left-0 top-0 h-[420px] w-[420px] rounded-full will-change-transform"
        style={{
          transform: "translate3d(-610px, -610px, 0)",
          background:
            "radial-gradient(circle, rgba(57,123,255,0.11) 0%, rgba(212,175,55,0.04) 40%, transparent 70%)",
        }}
      />
    </div>
  );
}
