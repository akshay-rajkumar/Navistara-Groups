"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Sparkles, X } from "lucide-react";
import { COMPANY_CONFIG } from "@/config/company";
import { NavistaraLogo } from "@/components/ui/NavistaraLogo";
import { useMotionSettings } from "@/components/ui/MotionContext";

interface NavbarProps {
  visible: boolean;
  onNavigate?: (id: string) => void;
}

const NAV_ITEMS: Array<{ id?: string; href?: string; label: string }> = [
  { id: "about", label: "About" },
  { id: "ecosystem", label: "Ecosystem" },
  { id: "innovation", label: "Innovation" },
  { id: "vision", label: "Vision" },
  { href: "/roles", label: "Roles" },
  { id: "registration", label: "Registration" },
  { id: "contact", label: "Contact" },
];

export function Navbar({ visible, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const { reducedMotion, setReducedMotion } = useMotionSettings();

  const handleLinkClick = (id: string) => {
    setMobileOpen(false);
    if (onNavigate) {
      onNavigate(id);
    } else {
      const el = document.getElementById(id);
      el?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
    }
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
        visible
          ? "translate-y-0 opacity-100"
          : "-translate-y-full opacity-0 pointer-events-none"
      }`}
    >
      <nav
        aria-label="Primary navigation"
        className="mx-auto mt-3 flex max-w-7xl items-center justify-between rounded-full border border-platinum/15 bg-space/75 px-4 py-2.5 backdrop-blur-xl shadow-[0_8px_36px_rgba(0,0,0,0.5)] sm:mx-6 lg:mx-auto lg:px-6"
      >
        <Link
          href="/"
          className="flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric rounded-full pr-2"
        >
          <NavistaraLogo size={38} />
          <div className="leading-tight">
            <span className="block font-display text-sm font-bold tracking-[0.14em] text-pure">
              {COMPANY_CONFIG.brand.name}
            </span>
            <span className="hidden sm:block text-[10px] tracking-wider text-gold/90">
              {COMPANY_CONFIG.brand.primaryTagline}
            </span>
          </div>
        </Link>

        {/* Desktop Links */}
        <div className="hidden lg:flex items-center gap-6">
          {NAV_ITEMS.map((item) =>
            item.href ? (
              <Link
                key={item.label}
                href={item.href}
                className={`text-xs font-medium uppercase tracking-[0.14em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric rounded px-1.5 py-0.5 ${
                  pathname === item.href
                    ? "text-gold"
                    : "text-platinum hover:text-pure"
                }`}
              >
                {item.label}
              </Link>
            ) : onNavigate ? (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLinkClick(item.id!)}
                className="text-xs font-medium uppercase tracking-[0.14em] text-platinum transition hover:text-pure focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric rounded px-1 py-0.5"
              >
                {item.label}
              </button>
            ) : (
              <Link
                key={item.id}
                href={`/#${item.id}`}
                className="text-xs font-medium uppercase tracking-[0.14em] text-platinum transition hover:text-pure focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric rounded px-1 py-0.5"
              >
                {item.label}
              </Link>
            )
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setReducedMotion(!reducedMotion)}
            aria-pressed={reducedMotion}
            title={
              reducedMotion
                ? "Switch to Full 3D Motion Mode"
                : "Switch to Reduced Motion Accessibility Mode"
            }
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric ${
              reducedMotion
                ? "border-gold/60 bg-gold/15 text-gold"
                : "border-platinum/20 bg-midnight/60 text-platinum hover:border-electric/50 hover:text-pure"
            }`}
          >
            <Sparkles className="h-3 w-3" />
            <span>{reducedMotion ? "Lite Motion" : "3D Mode"}</span>
          </button>

          {onNavigate ? (
            <button
              type="button"
              onClick={() => handleLinkClick("contact")}
              className="hidden md:inline-flex rounded-full bg-electric px-4 py-1.5 text-xs font-medium text-pure transition hover:bg-[#4e8aff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric"
            >
              Partner With Us
            </button>
          ) : (
            <Link
              href="/#contact"
              className="hidden md:inline-flex rounded-full bg-electric px-4 py-1.5 text-xs font-medium text-pure transition hover:bg-[#4e8aff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric"
            >
              Partner With Us
            </Link>
          )}

          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex lg:hidden items-center justify-center rounded-full border border-platinum/20 p-2 text-pure hover:border-electric"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="mx-4 mt-2 rounded-2xl border border-platinum/15 bg-space/95 p-5 backdrop-blur-2xl lg:hidden shadow-2xl">
          <div className="flex flex-col gap-3">
            {NAV_ITEMS.map((item) =>
              item.href ? (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-3 py-2.5 text-left text-sm font-medium tracking-wide transition hover:bg-midnight ${
                    pathname === item.href
                      ? "text-gold bg-midnight/60"
                      : "text-platinum hover:text-pure"
                  }`}
                >
                  {item.label}
                </Link>
              ) : onNavigate ? (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLinkClick(item.id!)}
                  className="rounded-xl px-3 py-2.5 text-left text-sm font-medium tracking-wide text-platinum transition hover:bg-midnight hover:text-pure"
                >
                  {item.label}
                </button>
              ) : (
                <Link
                  key={item.id}
                  href={`/#${item.id}`}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-left text-sm font-medium tracking-wide text-platinum transition hover:bg-midnight hover:text-pure"
                >
                  {item.label}
                </Link>
              )
            )}
            <button
              type="button"
              onClick={() => {
                setReducedMotion(!reducedMotion);
                setMobileOpen(false);
              }}
              className="mt-2 flex items-center justify-between rounded-xl border border-platinum/15 px-3 py-2.5 text-xs text-platinum"
            >
              <span>Reduced Motion Accessibility</span>
              <span className="text-gold">{reducedMotion ? "ON" : "OFF"}</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
