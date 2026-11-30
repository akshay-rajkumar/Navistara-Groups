"use client";

import { useEffect, useState } from "react";
import { useMotionSettings } from "./MotionContext";

export function CursorGlow() {
  const { reducedMotion, isMobile, hasMounted } = useMotionSettings();
  const [pos, setPos] = useState({ x: -400, y: -400 });
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!hasMounted || reducedMotion || isMobile) return;

    const onMove = (e: MouseEvent) => {
      setPos({ x: e.clientX, y: e.clientY });
      if (!visible) setVisible(true);
    };
    const onLeave = () => setVisible(false);

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [hasMounted, reducedMotion, isMobile, visible]);

  if (!hasMounted || reducedMotion || isMobile) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 transition-opacity duration-500"
      style={{ opacity: visible ? 1 : 0 }}
    >
      <div
        className="absolute h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          left: pos.x,
          top: pos.y,
          background:
            "radial-gradient(circle, rgba(57,123,255,0.11) 0%, rgba(212,175,55,0.04) 40%, transparent 70%)",
        }}
      />
    </div>
  );
}
