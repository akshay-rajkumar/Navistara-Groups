"use client";

import Image from "next/image";
import { COMPANY_CONFIG } from "@/config/company";

interface NavistaraLogoProps {
  size?: number;
  className?: string;
  priority?: boolean;
  glow?: boolean;
  src?: string;
}

/**
 * Renders the original Navistara Groups emblem without redesign, distortion, or replacement.
 */
export function NavistaraLogo({
  size = 48,
  className = "",
  priority = false,
  glow = false,
  src,
}: NavistaraLogoProps) {
  const logoSrc = src || COMPANY_CONFIG.brand.logoPath;
  const isExternalOrData =
    logoSrc.startsWith("data:") || logoSrc.startsWith("http");

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full overflow-hidden ${
        glow ? "shadow-[0_0_32px_rgba(212,175,55,0.28)]" : ""
      } ${className}`}
      style={{ width: size, height: size }}
    >
      {isExternalOrData ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoSrc}
          alt="Navistara Groups official emblem"
          width={size}
          height={size}
          className="h-full w-full object-contain rounded-full select-none"
        />
      ) : (
        <Image
          src={logoSrc}
          alt="Navistara Groups official emblem"
          width={size}
          height={size}
          priority={priority}
          className="h-full w-full object-contain rounded-full select-none"
        />
      )}
    </div>
  );
}
