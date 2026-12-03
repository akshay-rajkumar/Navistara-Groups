import type { Metadata } from "next";
import { COMPANY_CONFIG } from "@/config/company";
import { loadLivePublicCards } from "@/lib/realtime";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { LiveRolesSection } from "@/components/realtime/LiveContentBridges";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Company Roles & Leadership",
  description: `Meet the CEO, founders, and team members powering ${COMPANY_CONFIG.brand.name}.`,
};

export default async function RolesPage() {
  const { roles, sealedQueries } = await loadLivePublicCards();

  return (
    <div className="min-h-screen bg-space text-pure flex flex-col">
      <Navbar visible />
      <main id="main-content" className="flex-1">
        <LiveRolesSection
          initialRoles={roles}
          sealedQuery={sealedQueries?.roles ?? null}
          standalone
        />
      </main>
      <Footer />
    </div>
  );
}
