"use client";

import React from "react";
import Link from "next/link";
import { COMPANY_CONFIG } from "@/config/company";
import { NavistaraLogo } from "@/components/ui/NavistaraLogo";
import { useSiteSettings } from "@/components/layout/SiteSettingsContext";

export function Footer() {
  const year = new Date().getFullYear();
  const settings = useSiteSettings();
  const enterpriseLinks = settings.footerLinks.filter(
    (l) => l.group === "Enterprise" && l.visible !== false
  );
  const governanceLinks = settings.footerLinks.filter(
    (l) => l.group === "Governance" && l.visible !== false
  );

  return (
    <footer className="relative border-t border-pure/10 bg-space px-6 py-16 md:px-12">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3.5">
              <NavistaraLogo size={54} glow src={settings.logoUrl} />
              <div>
                <h2 className="font-display text-lg font-bold tracking-[0.16em] text-pure">
                  {settings.siteName}
                </h2>
                <p className="text-xs text-gold">{settings.primaryTagline}</p>
              </div>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-platinum/75">
              {settings.closingStatement}
            </p>
            <p className="text-[11px] text-platinum/50">
              {COMPANY_CONFIG.earthSequence.imageryAttribution}
            </p>
          </div>

          <div className="md:col-span-4 grid grid-cols-2 gap-6 text-sm">
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-gold">
                Enterprise
              </h3>
              <ul className="space-y-2 text-platinum/80">
                {enterpriseLinks.map((link) => (
                  <li key={link.id}>
                    <Link href={link.href} className="hover:text-pure transition">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-gold">
                Governance
              </h3>
              <ul className="space-y-2 text-platinum/80">
                {governanceLinks.map((link) => (
                  <li key={link.id}>
                    <Link href={link.href} className="hover:text-pure transition">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-gold">
              Connect
            </h3>
            {settings.contactEmail && (
              <p className="text-sm">
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="text-electric hover:text-gold transition"
                >
                  {settings.contactEmail}
                </a>
              </p>
            )}
            {settings.contactPhone && (
              <p className="text-xs text-platinum/80">{settings.contactPhone}</p>
            )}
            {settings.socialLinks.length > 0 ? (
              <ul className="space-y-2 text-sm text-platinum/80">
                {settings.socialLinks.map((social) => (
                  <li key={social.label}>
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-pure transition"
                    >
                      {social.label}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs leading-relaxed text-platinum/55">
                {settings.registeredLocation}
              </p>
            )}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-pure/10 pt-8 text-xs text-platinum/60 sm:flex-row">
          <p>
            © {year} {settings.siteName}. All rights reserved.
          </p>
          <p>{settings.registeredLocation}</p>
        </div>
      </div>
    </footer>
  );
}
