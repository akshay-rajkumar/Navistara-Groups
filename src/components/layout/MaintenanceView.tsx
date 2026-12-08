import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import type { SiteSettings } from "@/lib/cms-types";
import { NavistaraLogo } from "@/components/ui/NavistaraLogo";

export function MaintenanceView({ settings }: { settings: SiteSettings }) {
  return (
    <div className="min-h-screen bg-space text-pure flex items-center justify-center px-6 py-16">
      <div className="max-w-xl w-full glass-panel-gold rounded-3xl p-8 md:p-12 text-center space-y-6">
        <div className="flex justify-center">
          <NavistaraLogo size={84} glow src={settings.logoUrl} />
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.2em] text-gold">
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>Maintenance Mode</span>
        </div>
        <h1 className="font-display text-3xl font-bold text-pure sm:text-4xl">
          {settings.maintenance.title || "Scheduled Maintenance"}
        </h1>
        <p className="text-sm leading-relaxed text-platinum sm:text-base">
          {settings.maintenance.message}
        </p>
        {settings.contactEmail && (
          <p className="text-xs text-platinum/75">
            Urgent inquiries:{" "}
            <a
              href={`mailto:${settings.contactEmail}`}
              className="text-electric hover:text-gold transition"
            >
              {settings.contactEmail}
            </a>
          </p>
        )}
        <div className="pt-2">
          <Link
            href="/admin"
            className="inline-flex items-center rounded-full border border-platinum/20 px-4 py-2 text-xs text-platinum/70 hover:border-gold hover:text-gold transition"
          >
            Administrator Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
