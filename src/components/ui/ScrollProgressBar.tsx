"use client";

import { useEffect, useRef } from "react";

export function ScrollProgressBar() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      if (!barRef.current) return;
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      const ratio =
        scrollable <= 0
          ? 0
          : Math.min(1, Math.max(0, window.scrollY / scrollable));
      barRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed left-0 top-0 z-[70] h-[2px] w-full bg-pure/5"
    >
      <div
        ref={barRef}
        className="h-full w-full origin-left bg-gradient-to-r from-electric via-[#7cb0ff] to-gold will-change-transform"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}
