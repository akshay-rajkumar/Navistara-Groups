"use client";

import React from "react";
import Link from "next/link";
import { COMPANY_CONFIG } from "@/config/company";
import { NavistaraLogo } from "@/components/ui/NavistaraLogo";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="relative border-t border-pure/10 bg-space px-6 py-16 md:px-12">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3.5">
              <NavistaraLogo size={54} glow />
              <div>
                <h2 className="font-display text-lg font-bold tracking-[0.16em] text-pure">
                  {COMPANY_CONFIG.brand.name}
                </h2>
                <p className="text-xs text-gold">
                  {COMPANY_CONFIG.brand.primaryTagline}
                </p>
              </div>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-platinum/75">
              {COMPANY_CONFIG.brand.closingStatement}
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
                <li>
                  <Link href="/#about" className="hover:text-pure transition">
                    About
                  </Link>
                </li>
                <li>
                  <Link href="/#ecosystem" className="hover:text-pure transition">
                    Business Divisions
                  </Link>
                </li>
                <li>
                  <Link href="/#innovation" className="hover:text-pure transition">
                    Innovation
                  </Link>
                </li>
                <li>
                  <Link href="/roles" className="hover:text-pure transition">
                    Company Roles & Team
                  </Link>
                </li>
                <li>
                  <Link href="/careers" className="hover:text-pure transition">
                    Careers
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-gold">
                Governance
              </h3>
              <ul className="space-y-2 text-platinum/80">
                <li>
                  <Link href="/#contact" className="hover:text-pure transition">
                    Contact
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="hover:text-pure transition">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-pure transition">
                    Terms & Conditions
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-gold">
              Connect
            </h3>
            {COMPANY_CONFIG.contact.businessEmail && (
              <p className="text-sm">
                <a
                  href={`mailto:${COMPANY_CONFIG.contact.businessEmail}`}
                  className="text-electric hover:text-gold transition"
                >
                  {COMPANY_CONFIG.contact.businessEmail}
                </a>
              </p>
            )}
            {COMPANY_CONFIG.socialLinks.length > 0 ? (
              <ul className="space-y-2 text-sm text-platinum/80">
                {COMPANY_CONFIG.socialLinks.map((social) => (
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
                {COMPANY_CONFIG.registration.registeredLocation}
              </p>
            )}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-pure/10 pt-8 text-xs text-platinum/60 sm:flex-row">
          <p>
            © {year} {COMPANY_CONFIG.brand.name}. All rights reserved.
          </p>
          <p>{COMPANY_CONFIG.registration.registeredLocation}</p>
        </div>
      </div>
    </footer>
  );
}
