import { NextRequest, NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/admin-auth";
import type {
  AnalyticsDatePreset,
  AnalyticsPageMetric,
} from "@/lib/analytics-types";
import {
  buildAnalyticsCsv,
  queryAnalyticsReport,
} from "@/lib/analytics-store";

export const dynamic = "force-dynamic";

const PRESETS = new Set<AnalyticsDatePreset>([
  "today",
  "yesterday",
  "7d",
  "30d",
  "90d",
  "this_month",
  "last_month",
  "this_year",
  "custom",
]);

const SORT_FIELDS = new Set<keyof AnalyticsPageMetric>([
  "path",
  "views",
  "uniqueVisitors",
  "avgTimeSec",
  "entries",
  "exits",
  "bounceRatePct",
]);

export async function GET(request: NextRequest) {
  const auth = await requireAdminAccess(request, {
    permission: "view_analytics",
  });
  if (!auth.ok) return auth.response;

  const sp = request.nextUrl.searchParams;
  const rawPreset = sp.get("preset") as AnalyticsDatePreset | null;
  const preset: AnalyticsDatePreset =
    rawPreset && PRESETS.has(rawPreset) ? rawPreset : "30d";
  const startDate = sp.get("start");
  const endDate = sp.get("end");
  const compare = sp.get("compare") === "1";
  const timeoutRaw = Number(sp.get("timeout") || 120);
  const inactivityTimeoutSec = Number.isFinite(timeoutRaw) ? timeoutRaw : 120;
  const pageFilter = sp.get("pageFilter") || "";
  const rawSort = sp.get("sortBy") as keyof AnalyticsPageMetric | null;
  const sortBy: keyof AnalyticsPageMetric =
    rawSort && SORT_FIELDS.has(rawSort) ? rawSort : "views";
  const sortDir = sp.get("sortDir") === "asc" ? "asc" : "desc";
  const tzRaw = Number(sp.get("tzOffset") || 0);
  const tzOffsetMinutes = Number.isFinite(tzRaw) ? tzRaw : 0;

  try {
    const report = await queryAnalyticsReport({
      preset,
      startDate,
      endDate,
      compare,
      inactivityTimeoutSec,
      pageFilter,
      sortBy,
      sortDir,
      tzOffsetMinutes,
    });

    if (sp.get("export") === "csv") {
      const csv = buildAnalyticsCsv(report);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="navistara-analytics-${report.range.startDate}-to-${report.range.endDate}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return NextResponse.json(
      { ok: true, report },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error ? err.message : "Failed to load analytics.",
      },
      { status: 500 }
    );
  }
}
