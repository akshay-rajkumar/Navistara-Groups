import { NextRequest, NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/admin-auth";
import { getAdminCards } from "@/lib/db";
import {
  getAnalyticsSummary,
  listAdminUsers,
  listAuditLogs,
  listMediaAssets,
  listPages,
  listSections,
} from "@/lib/cms-store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminAccess(request, { permission: "view_analytics" });
  if (!auth.ok) return auth.response;

  try {
    const [analytics, cards, pages, sections, media, users, logs] =
      await Promise.all([
        getAnalyticsSummary(),
        getAdminCards(),
        listPages(),
        listSections(),
        listMediaAssets(),
        listAdminUsers(),
        listAuditLogs(25),
      ]);

    return NextResponse.json(
      {
        ok: true,
        analytics,
        counts: {
          totalVisitors: analytics.uniqueVisitors,
          totalPageViews: analytics.totalViews,
          registeredUsers: users.length,
          publishedPages: pages.filter((p) => p.status === "published" && p.isVisible).length,
          totalPages: pages.length,
          totalSections: sections.length,
          contentItems:
            cards.divisions.length +
            cards.projects.length +
            cards.roles.length +
            sections.length,
          mediaAssets: media.length,
        },
        recentActivities: logs,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message: err instanceof Error ? err.message : "Failed to load overview.",
      },
      { status: 500 }
    );
  }
}
