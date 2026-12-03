import type { Metadata } from "next";
import { getAdminSession, isAdminAuthConfigured } from "@/lib/admin-auth";
import { isDatabaseConfigured } from "@/lib/db";
import { getNeonServiceStatus } from "@/lib/neon";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Console",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  const session = await getAdminSession();
  return (
    <AdminDashboard
      initialSessionEmail={session?.email ?? null}
      authConfigured={isAdminAuthConfigured()}
      dbConfigured={isDatabaseConfigured()}
      neonStatus={getNeonServiceStatus()}
    />
  );
}
