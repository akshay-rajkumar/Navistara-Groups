"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  FileText,
  FolderOpen,
  Layers,
  Mail,
  Plus,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import type { AnalyticsSummary, AuditLogEntry } from "@/lib/cms-types";

interface OverviewData {
  analytics: AnalyticsSummary;
  counts: {
    totalVisitors: number;
    totalPageViews: number;
    registeredUsers: number;
    publishedPages: number;
    totalPages: number;
    totalSections: number;
    contentItems: number;
    mediaAssets: number;
  };
  recentActivities: AuditLogEntry[];
}

export function OverviewAnalyticsTab({
  unreadInquiries,
  onNavigateTab,
}: {
  unreadInquiries: number;
  onNavigateTab: (tab: string) => void;
}) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.ok) {
        setData(json);
      } else {
        setError(json.message || "Could not load analytics.");
      }
    } catch {
      setError("Network error while loading analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center text-sm text-platinum">
        Loading real-time dashboard analytics...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-3xl border border-red-400/40 bg-red-500/10 p-6 text-sm text-red-200">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const { counts, analytics, recentActivities } = data;
  const maxViews = Math.max(1, ...analytics.dailySeries.map((d) => d.views));

  const kpis = [
    {
      label: "Unique Visitors",
      value: counts.totalVisitors,
      sub: `${counts.totalPageViews} total page views`,
      icon: TrendingUp,
      accent: "text-electric",
    },
    {
      label: "Registered Admins & Staff",
      value: counts.registeredUsers,
      sub: "Role-based access accounts",
      icon: Users,
      accent: "text-gold",
    },
    {
      label: "Published Pages",
      value: counts.publishedPages,
      sub: `${counts.totalPages} total managed pages`,
      icon: FileText,
      accent: "text-emerald-300",
    },
    {
      label: "Managed Content Items",
      value: counts.contentItems,
      sub: `${counts.totalSections} sections · ${counts.mediaAssets} media files`,
      icon: Layers,
      accent: "text-[#9bc0ff]",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="gradient-border-card p-5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider text-platinum/70">
                  {kpi.label}
                </span>
                <Icon className={`h-4 w-4 ${kpi.accent}`} />
              </div>
              <div className="mt-3 font-display text-3xl font-bold text-pure tabular-nums">
                {kpi.value}
              </div>
              <p className="mt-1 text-xs text-platinum/65">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-gold mr-2">
            Quick Actions
          </span>
          <button
            type="button"
            onClick={() => onNavigateTab("analytics")}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500 hover:text-space transition"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Live Analytics</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("sections")}
            className="inline-flex items-center gap-1.5 rounded-full bg-electric px-3.5 py-1.5 text-xs font-semibold text-pure hover:bg-[#4e8aff] transition"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Manage Sections</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("pages")}
            className="inline-flex items-center gap-1.5 rounded-full border border-gold/45 bg-gold/10 px-3.5 py-1.5 text-xs font-semibold text-gold hover:bg-gold hover:text-space transition"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>New / Edit Pages</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("media")}
            className="inline-flex items-center gap-1.5 rounded-full border border-platinum/25 px-3.5 py-1.5 text-xs text-platinum hover:border-electric hover:text-pure transition"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>Media Library</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("mail")}
            className="inline-flex items-center gap-1.5 rounded-full border border-platinum/25 px-3.5 py-1.5 text-xs text-platinum hover:border-gold hover:text-gold transition"
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Inquiries ({unreadInquiries} unread)</span>
          </button>
        </div>

        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-full border border-platinum/20 px-3 py-1.5 text-xs text-platinum hover:border-electric transition"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Traffic Chart + Top Pages */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-pure flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-electric" />
                <span>14-Day Website Traffic</span>
              </h2>
              <p className="text-xs text-platinum/70">
                {analytics.viewsLast7Days} views in last 7 days ·{" "}
                {analytics.viewsLast30Days} views in last 30 days
              </p>
            </div>
            <div className="flex gap-3 text-[11px] text-platinum/75">
              {analytics.deviceBreakdown.map((d) => (
                <span
                  key={d.device}
                  className="rounded-full border border-pure/10 bg-midnight/60 px-2.5 py-0.5 capitalize"
                >
                  {d.device}: {d.count}
                </span>
              ))}
            </div>
          </div>

          <div className="flex h-44 items-end gap-2 pt-4">
            {analytics.dailySeries.map((day) => {
              const pct = Math.max(4, Math.round((day.views / maxViews) * 100));
              return (
                <div
                  key={day.date}
                  className="group flex flex-1 flex-col items-center gap-1.5 h-full justify-end"
                  title={`${day.date}: ${day.views} views, ${day.visitors} visitors`}
                >
                  <span className="text-[10px] font-mono text-platinum/60 opacity-0 group-hover:opacity-100 transition">
                    {day.views}
                  </span>
                  <div
                    className="w-full rounded-t-lg bg-gradient-to-t from-electric/80 to-gold/80 transition-all group-hover:from-electric group-hover:to-gold"
                    style={{ height: `${pct}%` }}
                  />
                  <span className="text-[9px] font-mono text-platinum/55">
                    {day.date.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 glass-panel rounded-3xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-pure">
            Top Visited Pages
          </h2>
          {analytics.topPages.length === 0 ? (
            <p className="text-xs text-platinum/65 py-6 text-center">
              Page views will populate here automatically as visitors browse your website.
            </p>
          ) : (
            <div className="space-y-2.5">
              {analytics.topPages.map((p) => (
                <div
                  key={p.path}
                  className="flex items-center justify-between rounded-xl border border-pure/10 bg-midnight/45 px-3.5 py-2.5 text-xs"
                >
                  <span className="truncate font-mono text-platinum">
                    {p.path}
                  </span>
                  <span className="font-bold text-gold tabular-nums">
                    {p.views}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Admin Activity */}
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-pure flex items-center gap-2">
            <Activity className="h-4 w-4 text-gold" />
            <span>Recent Admin Activities & Updates</span>
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab("audit")}
            className="text-xs text-electric hover:text-gold transition"
          >
            View All Logs →
          </button>
        </div>

        {recentActivities.length === 0 ? (
          <p className="text-xs text-platinum/65 py-4">
            No administrative actions recorded yet. Every edit, publish, upload, and login is logged automatically.
          </p>
        ) : (
          <div className="divide-y divide-pure/10">
            {recentActivities.slice(0, 8).map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-electric" />
                  <span className="font-medium text-pure truncate">
                    {log.summary}
                  </span>
                  <span className="rounded-full border border-pure/10 px-2 py-0.5 text-[10px] font-mono text-gold">
                    {log.action}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-platinum/60">
                  <span>{log.actorEmail}</span>
                  <span>{new Date(log.createdAt).toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
