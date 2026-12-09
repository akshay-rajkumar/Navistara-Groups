"use client";

import React, { useEffect, useRef } from "react";
import { useMotionSettings } from "./MotionContext";

interface MagneticButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "gold";
  strength?: number;
  href?: string;
}

export function MagneticButton({
  children,
  variant = "primary",
  strength = 0.28,
  className = "",
  href,
  onClick,
  ...props
}: MagneticButtonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);
  const { reducedMotion, isMobile } = useMotionSettings();

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || isMobile || !ref.current) return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      if (!ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const relX = clientX - (rect.left + rect.width / 2);
      const relY = clientY - (rect.top + rect.height / 2);
      ref.current.style.transition = "transform 0.08s linear";
      ref.current.style.transform = `translate3d(${(relX * strength).toFixed(2)}px, ${(relY * strength).toFixed(2)}px, 0)`;
    });
  };

  const handleMouseLeave = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (ref.current) {
      ref.current.style.transition =
        "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)";
      ref.current.style.transform = "translate3d(0px, 0px, 0)";
    }
  };

  const variantClasses =
    variant === "gold"
      ? "bg-gradient-to-r from-[#f3d97d] via-[#d4af37] to-[#b58e24] text-space font-semibold shadow-[0_0_30px_rgba(212,175,55,0.28)] hover:shadow-[0_0_42px_rgba(212,175,55,0.45)]"
      : variant === "secondary"
      ? "glass-panel text-pure border border-platinum/25 hover:border-electric/60 hover:bg-midnight/80"
      : "bg-electric text-pure font-medium shadow-[0_0_28px_rgba(57,123,255,0.35)] hover:bg-[#4c88ff] hover:shadow-[0_0_42px_rgba(57,123,255,0.55)]";

  const sharedClass = `group relative inline-flex items-center justify-center gap-2.5 rounded-full px-7 py-3.5 text-sm tracking-wide transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric focus-visible:ring-offset-2 focus-visible:ring-offset-space ${variantClasses} ${className}`;

  const content = (
    <span className="relative z-10 inline-flex items-center gap-2">
      {children}
    </span>
  );

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="inline-block will-change-transform"
      style={{
        transform: "translate3d(0px, 0px, 0)",
        transition: "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      {href ? (
        <a href={href} className={sharedClass}>
          {content}
        </a>
      ) : (
        <button type={props.type ?? "button"} onClick={onClick} className={sharedClass} {...props}>
          {content}
        </button>
      )}
    </div>
  );
}
