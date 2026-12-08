"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownUp,
  BarChart3,
  Calendar,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  Filter,
  Laptop,
  MousePointerClick,
  Pause,
  Play,
  Printer,
  Radio,
  RefreshCw,
  Share2,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import type {
  AnalyticsDashboardReport,
  AnalyticsDatePreset,
  AnalyticsPageMetric,
  AnalyticsRealtimeSnapshot,
} from "@/lib/analytics-types";
import { WorldAnalyticsMap } from "@/components/admin/WorldAnalyticsMap";

const DATE_PRESETS: Array<{ id: AnalyticsDatePreset; label: string }> = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7d", label: "Last 7 Days" },
  { id: "30d", label: "Last 30 Days" },
  { id: "90d", label: "Last 90 Days" },
  { id: "this_month", label: "This Month" },
  { id: "last_month", label: "Last Month" },
  { id: "this_year", label: "This Year" },
  { id: "custom", label: "Custom Range" },
];

const TIMEOUT_OPTIONS = [
  { sec: 60, label: "1 min inactivity" },
  { sec: 120, label: "2 min inactivity" },
  { sec: 300, label: "5 min inactivity" },
  { sec: 600, label: "10 min inactivity" },
  { sec: 900, label: "15 min inactivity" },
];

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0s";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s}s`;
  return `${m}m ${s}s`;
}

function DeltaBadge({
  value,
  suffix = "%",
  invertGood = false,
}: {
  value: number | null | undefined;
  suffix?: string;
  invertGood?: boolean;
}) {
  if (value === null || value === undefined) return null;
  const good = invertGood ? value <= 0 : value >= 0;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
        good
          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-400/30"
          : "bg-red-500/15 text-red-300 border border-red-400/30"
      }`}
    >
      {value > 0 ? `+${value}` : value}
      {suffix} vs prev
    </span>
  );
}

function InteractiveTrafficChart({
  series,
}: {
  series: AnalyticsDashboardReport["timeSeries"];
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (series.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-2xl border border-pure/10 bg-space/40 text-xs text-platinum/65">
        No traffic recorded in the selected date range yet.
      </div>
    );
  }

  const width = 760;
  const height = 220;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxY = Math.max(
    4,
    ...series.map((d) => Math.max(d.views, d.uniqueVisitors))
  );

  const ptX = (i: number) =>
    series.length <= 1
      ? padL + plotW / 2
      : padL + (i / (series.length - 1)) * plotW;
  const ptY = (val: number) => padT + plotH - (val / maxY) * plotH;

  const viewsPoints = series.map((d, i) => `${ptX(i)},${ptY(d.views)}`).join(" ");
  const visitorsPoints = series
    .map((d, i) => `${ptX(i)},${ptY(d.uniqueVisitors)}`)
    .join(" ");

  const areaViews = `M${ptX(0)},${padT + plotH} ${series
    .map((d, i) => `L${ptX(i)},${ptY(d.views)}`)
    .join(" ")} L${ptX(series.length - 1)},${padT + plotH} Z`;

  const hovered = hoverIdx !== null ? series[hoverIdx] : null;

  return (
    <div className="relative select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Visitors and page views over time chart"
      >
        <defs>
          <linearGradient id="viewsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#397BFF" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#397BFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal Y gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const y = padT + plotH * (1 - frac);
          const labelVal = Math.round(maxY * frac);
          return (
            <g key={frac}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="rgba(200,205,213,0.1)"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-platinum/55 text-[10px] font-mono"
              >
                {labelVal}
              </text>
            </g>
          );
        })}

        {/* Area & Lines */}
        <path d={areaViews} fill="url(#viewsFill)" />
        <polyline
          fill="none"
          stroke="#397BFF"
          strokeWidth="2.4"
          strokeLinejoin="round"
          points={viewsPoints}
        />
        <polyline
          fill="none"
          stroke="#D4AF37"
          strokeWidth="2.2"
          strokeDasharray="4 2"
          strokeLinejoin="round"
          points={visitorsPoints}
        />

        {/* Hover targets + X labels */}
        {series.map((d, i) => {
          const x = ptX(i);
          const showLabel =
            series.length <= 14 ||
            i === 0 ||
            i === series.length - 1 ||
            i % Math.ceil(series.length / 8) === 0;
          const colW = Math.max(8, plotW / Math.max(1, series.length));
          return (
            <g key={d.date}>
              {showLabel && (
                <text
                  x={x}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-platinum/60 text-[10px] font-mono"
                >
                  {d.label}
                </text>
              )}
              {hoverIdx === i && (
                <>
                  <line
                    x1={x}
                    y1={padT}
                    x2={x}
                    y2={padT + plotH}
                    stroke="rgba(212,175,55,0.45)"
                    strokeWidth="1"
                  />
                  <circle cx={x} cy={ptY(d.views)} r={4.5} fill="#397BFF" stroke="#fff" strokeWidth="1.5" />
                  <circle cx={x} cy={ptY(d.uniqueVisitors)} r={4.5} fill="#D4AF37" stroke="#fff" strokeWidth="1.5" />
                </>
              )}
              <rect
                x={x - colW / 2}
                y={padT}
                width={colW}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            </g>
          );
        })}
      </svg>

      {hovered && hoverIdx !== null && (
        <div
          style={{
            left: `${Math.min(78, Math.max(12, ((ptX(hoverIdx)) / width) * 100))}%`,
          }}
          className="pointer-events-none absolute top-2 -translate-x-1/2 rounded-xl border border-gold/40 bg-space/95 px-3 py-2 text-[11px] shadow-xl z-10"
        >
          <p className="font-mono font-bold text-pure">{hovered.date}</p>
          <p className="text-[#9bc0ff]">Page Views: {hovered.views}</p>
          <p className="text-gold">Unique Visitors: {hovered.uniqueVisitors}</p>
          <p className="text-platinum/75">
            New: {hovered.newVisitors} · Returning: {hovered.returningVisitors}
          </p>
        </div>
      )}
    </div>
  );
}

export function WebsiteAnalyticsTab() {
  const [preset, setPreset] = useState<AnalyticsDatePreset>("30d");
  const [customStart, setCustomStart] = useState(() =>
    new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10)
  );
  const [customEnd, setCustomEnd] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [compare, setCompare] = useState(false);
  const [timeoutSec, setTimeoutSec] = useState(120);
  const [pageFilter, setPageFilter] = useState("");
  const [sortBy, setSortBy] = useState<keyof AnalyticsPageMetric>("views");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const [report, setReport] = useState<AnalyticsDashboardReport | null>(null);
  const [realtimeOverride, setRealtimeOverride] =
    useState<AnalyticsRealtimeSnapshot | null>(null);
  const [streamConnected, setStreamConnected] = useState(false);
  const [streamPaused, setStreamPaused] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const tzOffset = useMemo(
    () => (typeof window !== "undefined" ? new Date().getTimezoneOffset() : 0),
    []
  );

  const buildQueryString = useCallback(
    (extra?: Record<string, string>) => {
      const sp = new URLSearchParams({
        preset,
        timeout: String(timeoutSec),
        tzOffset: String(tzOffset),
        sortBy,
        sortDir,
      });
      if (compare) sp.set("compare", "1");
      if (preset === "custom") {
        sp.set("start", customStart);
        sp.set("end", customEnd);
      }
      if (pageFilter.trim()) sp.set("pageFilter", pageFilter.trim());
      if (extra) {
        Object.entries(extra).forEach(([k, v]) => sp.set(k, v));
      }
      return sp.toString();
    },
    [preset, timeoutSec, tzOffset, sortBy, sortDir, compare, customStart, customEnd, pageFilter]
  );

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/analytics?${buildQueryString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setReport(json.report);
        setRealtimeOverride(json.report.realtime);
      } else {
        setError(json.message || "Failed to load website analytics.");
      }
    } catch {
      setError("Network error while loading website analytics.");
    } finally {
      setLoading(false);
    }
  }, [buildQueryString]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  // Real-time Server-Sent Events subscription
  useEffect(() => {
    if (streamPaused) {
      setStreamConnected(false);
      return;
    }

    const es = new EventSource(
      `/api/admin/analytics/stream?timeout=${encodeURIComponent(String(timeoutSec))}`
    );

    const onRealtime = (e: MessageEvent) => {
      try {
        const snap = JSON.parse(e.data) as AnalyticsRealtimeSnapshot;
        setRealtimeOverride(snap);
        setStreamConnected(true);
      } catch {
        // ignore malformed frame
      }
    };

    es.addEventListener("realtime", onRealtime);
    es.onopen = () => setStreamConnected(true);
    es.onerror = () => setStreamConnected(false);

    return () => {
      es.removeEventListener("realtime", onRealtime);
      es.close();
      setStreamConnected(false);
    };
  }, [timeoutSec, streamPaused]);

  const toggleSort = (col: keyof AnalyticsPageMetric) => {
    if (sortBy === col) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(col);
      setSortDir("desc");
    }
  };

  const handleExportCsv = () => {
    window.location.href = `/api/admin/analytics?${buildQueryString({
      export: "csv",
    })}`;
  };

  const handleExportPdf = () => {
    window.print();
  };

  if (loading && !report) {
    return (
      <div className="glass-panel rounded-3xl p-12 text-center text-sm text-platinum">
        Loading Google Analytics-grade visitor telemetry & real-time monitor...
      </div>
    );
  }

  if (error && !report) {
    return (
      <div className="rounded-3xl border border-red-400/40 bg-red-500/10 p-6 text-sm text-red-200">
        {error}
      </div>
    );
  }

  if (!report) return null;

  const rt = realtimeOverride ?? report.realtime;
  const k = {
    ...report.kpis,
    activeVisitors: rt.activeVisitors,
  };
  const comp = report.comparison;

  const newVsReturningTotal = Math.max(1, k.newVisitors + k.returningVisitors);
  const newPct = Math.round((k.newVisitors / newVsReturningTotal) * 100);
  const retPct = 100 - newPct;

  const totalDevices = Math.max(
    1,
    report.tech.devices.reduce((acc, d) => acc + d.count, 0)
  );
  const maxSourceSessions = Math.max(
    1,
    ...report.trafficSources.map((s) => s.sessions)
  );
  const maxSectionScore = Math.max(
    1,
    ...report.engagement.sections.map((s) => s.views + s.interactions)
  );

  return (
    <div className="space-y-6 analytics-print-root">
      {/* Header Controls: Date Filters, Comparison, Privacy Badge, CSV/PDF Exports */}
      <div className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-pure flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-electric" />
              <span>Website Analytics & Real-Time Telemetry</span>
            </h2>
            <p className="text-xs text-platinum/70 flex flex-wrap items-center gap-2 mt-0.5">
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin traffic & bots excluded automatically
              </span>
              <span>·</span>
              <span>
                Range: {report.range.startDate} to {report.range.endDate}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <label className="inline-flex items-center gap-1.5 rounded-full border border-platinum/20 px-3 py-1.5 text-xs text-platinum cursor-pointer">
              <input
                type="checkbox"
                checked={compare}
                onChange={(e) => setCompare(e.target.checked)}
                className="accent-gold"
              />
              <span>Compare Prior Period</span>
            </label>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-full border border-electric/40 bg-electric/10 px-3.5 py-1.5 text-xs font-medium text-[#9bc0ff] hover:bg-electric hover:text-pure transition"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3.5 py-1.5 text-xs font-medium text-gold hover:bg-gold hover:text-space transition"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              onClick={loadReport}
              className="inline-flex items-center gap-1.5 rounded-full border border-platinum/20 px-3 py-1.5 text-xs text-platinum hover:border-electric transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Date Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1 print:hidden">
          <Calendar className="h-3.5 w-3.5 text-gold mr-1" />
          {DATE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                preset === p.id
                  ? "bg-electric text-pure font-semibold shadow"
                  : "border border-pure/15 bg-space/60 text-platinum/80 hover:border-electric/50"
              }`}
            >
              {p.label}
            </button>
          ))}

          {preset === "custom" && (
            <div className="flex items-center gap-2 ml-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-xl border border-platinum/20 bg-space px-2.5 py-1 text-xs text-pure"
              />
              <span className="text-xs text-platinum">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-xl border border-platinum/20 bg-space px-2.5 py-1 text-xs text-pure"
              />
            </div>
          )}
        </div>
      </div>

      {/* Real-Time Live Visitor Monitoring Panel */}
      <section className="glass-panel-gold rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="relative flex h-3 w-3">
              {streamConnected && !streamPaused && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              )}
              <span
                className={`relative inline-flex h-3 w-3 rounded-full ${
                  streamPaused
                    ? "bg-amber-400"
                    : streamConnected
                    ? "bg-emerald-400"
                    : "bg-platinum/40"
                }`}
              />
            </span>
            <div>
              <h3 className="font-display text-lg font-bold text-pure flex items-center gap-2">
                <span>Real-Time Live Visitor Monitor</span>
                <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-mono uppercase text-emerald-300">
                  {streamPaused ? "Paused" : streamConnected ? "SSE Live Stream" : "Connecting"}
                </span>
              </h3>
              <p className="text-xs text-platinum/70">
                Estimated online visitors active within {rt.inactivityTimeoutSec}s (distinct from historical sessions).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <select
              aria-label="Inactivity timeout"
              value={timeoutSec}
              onChange={(e) => setTimeoutSec(Number(e.target.value))}
              className="rounded-full border border-platinum/20 bg-space/85 px-3 py-1.5 text-xs text-pure"
            >
              {TIMEOUT_OPTIONS.map((t) => (
                <option key={t.sec} value={t.sec}>
                  {t.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setStreamPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-full border border-platinum/25 px-3 py-1.5 text-xs text-platinum hover:border-gold hover:text-gold"
            >
              {streamPaused ? (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Resume Live</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause Live</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Counters */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-emerald-400/30 bg-space/70 p-4">
            <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-300">
              Currently Active Visitors
            </span>
            <div className="mt-1 font-display text-4xl font-bold text-pure tabular-nums">
              {rt.activeVisitors}
            </div>
            <p className="mt-1 text-[11px] text-platinum/65">
              Unique people viewing website right now
            </p>
          </div>
          <div className="rounded-2xl border border-electric/30 bg-space/70 p-4">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#9bc0ff]">
              Active Sessions
            </span>
            <div className="mt-1 font-display text-4xl font-bold text-pure tabular-nums">
              {rt.activeSessionsCount}
            </div>
            <p className="mt-1 text-[11px] text-platinum/65">
              Open active tabs / browsing sessions
            </p>
          </div>
          <div className="rounded-2xl border border-gold/30 bg-space/70 p-4">
            <span className="text-[11px] font-mono uppercase tracking-wider text-gold">
              Live Page Views (Last 30m)
            </span>
            <div className="mt-1 font-display text-4xl font-bold text-pure tabular-nums">
              {rt.livePageViewsLast30Min}
            </div>
            <p className="mt-1 text-[11px] text-platinum/65">
              Verified route hits in trailing 30 minutes
            </p>
          </div>
        </div>

        {/* Active Sessions + Live Activity Feed */}
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-2xl border border-pure/10 bg-space/65 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-gold">
                Active Visitor Sessions Right Now
              </h4>
              <Radio className="h-3.5 w-3.5 text-emerald-300" />
            </div>

            {rt.activeSessions.length === 0 ? (
              <p className="py-6 text-center text-xs text-platinum/60">
                No active visitors in the current {rt.inactivityTimeoutSec}s window.
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {rt.activeSessions.map((s) => (
                  <div
                    key={s.sessionId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-pure/10 bg-midnight/60 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-electric">
                          {s.currentPath}
                        </span>
                        <span className="text-[10px] text-platinum/60">
                          (from {s.entryPath})
                        </span>
                      </div>
                      <p className="text-[11px] text-platinum/75 mt-0.5">
                        {s.city && s.city !== "Localhost" ? `${s.city}, ` : ""}
                        {s.country} · {s.device} · {s.browser} ({s.os}) · {s.source}
                      </p>
                    </div>
                    <div className="text-right font-mono text-[11px] shrink-0">
                      <span className="text-gold">{s.pageViews} pv</span>
                      <span className="text-platinum/60 ml-2">
                        {formatDuration(s.durationSec)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-pure/10 bg-space/65 p-4 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-electric">
              Live Anonymous Activity Feed
            </h4>
            {rt.liveFeed.length === 0 ? (
              <p className="py-6 text-center text-xs text-platinum/60">
                Waiting for public website activity...
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {rt.liveFeed.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-start justify-between gap-2 border-b border-pure/10 pb-2 text-[11px] last:border-0"
                  >
                    <div className="min-w-0">
                      <p className="text-pure leading-snug">{evt.description}</p>
                      <p className="text-platinum/55 mt-0.5">
                        {evt.device} · {evt.browser}
                      </p>
                    </div>
                    <span className="font-mono text-[10px] text-platinum/55 shrink-0">
                      {new Date(evt.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Main Period KPI Cards (All 15 Requested Metrics) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="gradient-border-card p-4">
          <div className="flex justify-between text-[11px] font-mono uppercase text-platinum/70">
            <span>Total Visitors (Sessions)</span>
            <Users className="h-4 w-4 text-electric" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-pure tabular-nums">
            {k.totalVisitors}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-platinum/60">
            <span>{k.totalSessions} sessions</span>
            <DeltaBadge value={comp?.sessionsDeltaPct} />
          </div>
        </div>

        <div className="gradient-border-card p-4">
          <div className="flex justify-between text-[11px] font-mono uppercase text-platinum/70">
            <span>Unique Visitors</span>
            <UserCheck className="h-4 w-4 text-gold" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-pure tabular-nums">
            {k.uniqueVisitors}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-platinum/60">
            <span>{k.newVisitors} new · {k.returningVisitors} returning</span>
            <DeltaBadge value={comp?.uniqueVisitorsDeltaPct} />
          </div>
        </div>

        <div className="gradient-border-card p-4">
          <div className="flex justify-between text-[11px] font-mono uppercase text-platinum/70">
            <span>Total Page Views</span>
            <Eye className="h-4 w-4 text-[#9bc0ff]" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-pure tabular-nums">
            {k.totalPageViews}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-platinum/60">
            <span>{k.avgPagesPerSession} pages / session</span>
            <DeltaBadge value={comp?.pageViewsDeltaPct} />
          </div>
        </div>

        <div className="gradient-border-card p-4">
          <div className="flex justify-between text-[11px] font-mono uppercase text-platinum/70">
            <span>Avg Session Duration</span>
            <Clock className="h-4 w-4 text-emerald-300" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-pure tabular-nums">
            {formatDuration(k.avgSessionDurationSec)}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-platinum/60">
            <span>Engaged time</span>
            <DeltaBadge value={comp?.avgDurationDeltaPct} />
          </div>
        </div>

        <div className="gradient-border-card p-4">
          <div className="flex justify-between text-[11px] font-mono uppercase text-platinum/70">
            <span>Bounce Rate</span>
            <TrendingUp className="h-4 w-4 text-amber-300" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-pure tabular-nums">
            {k.bounceRatePct}%
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-platinum/60">
            <span>Single-page exits</span>
            <DeltaBadge value={comp?.bounceRateDeltaPts} suffix=" pts" invertGood />
          </div>
        </div>
      </div>

      {/* Period Lifecycle Counters (Today, Yesterday, Week, Month, Year) */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Active Online Now", val: k.activeVisitors, accent: "text-emerald-300" },
          { label: "Visitors Today", val: k.visitorsToday, accent: "text-electric" },
          { label: "Visitors Yesterday", val: k.visitorsYesterday, accent: "text-platinum" },
          { label: "Visitors This Week", val: k.visitorsThisWeek, accent: "text-[#9bc0ff]" },
          { label: "Visitors This Month", val: k.visitorsThisMonth, accent: "text-gold" },
          { label: "Visitors This Year", val: k.visitorsThisYear, accent: "text-pure" },
        ].map((item) => (
          <div
            key={item.label}
            className="glass-panel rounded-2xl px-4 py-3 flex flex-col justify-between"
          >
            <span className="text-[10px] font-mono uppercase tracking-wider text-platinum/65">
              {item.label}
            </span>
            <span className={`mt-1 font-display text-2xl font-bold tabular-nums ${item.accent}`}>
              {item.val}
            </span>
          </div>
        ))}
      </div>

      {/* Interactive Traffic Chart + New vs Returning */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-pure">
                Visitors & Page Views Over Time
              </h3>
              <p className="text-xs text-platinum/70">
                Hover over any date/hour point for exact metrics & new/returning split.
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px]">
              <span className="flex items-center gap-1.5 text-[#9bc0ff]">
                <span className="h-2.5 w-2.5 rounded-full bg-electric" />
                Page Views
              </span>
              <span className="flex items-center gap-1.5 text-gold">
                <span className="h-2.5 w-2.5 rounded-full bg-gold" />
                Unique Visitors
              </span>
            </div>
          </div>

          <InteractiveTrafficChart series={report.timeSeries} />
        </div>

        <div className="lg:col-span-4 glass-panel rounded-3xl p-6 space-y-5">
          <h3 className="font-display text-lg font-bold text-pure flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-gold" />
            <span>New vs Returning Visitors</span>
          </h3>

          <div className="space-y-3">
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-space border border-pure/10">
              <div
                className="bg-electric transition-all"
                style={{ width: `${newPct}%` }}
                title={`New: ${newPct}%`}
              />
              <div
                className="bg-gold transition-all"
                style={{ width: `${retPct}%` }}
                title={`Returning: ${retPct}%`}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-2xl border border-electric/30 bg-electric/10 p-3.5">
                <p className="text-[10px] font-mono uppercase text-[#9bc0ff]">
                  New Visitors
                </p>
                <p className="mt-1 font-display text-2xl font-bold text-pure">
                  {k.newVisitors}
                </p>
                <p className="text-[11px] text-platinum/70">{newPct}% of unique</p>
              </div>
              <div className="rounded-2xl border border-gold/30 bg-gold/10 p-3.5">
                <p className="text-[10px] font-mono uppercase text-gold">
                  Returning
                </p>
                <p className="mt-1 font-display text-2xl font-bold text-pure">
                  {k.returningVisitors}
                </p>
                <p className="text-[11px] text-platinum/70">{retPct}% of unique</p>
              </div>
            </div>
          </div>

          <div className="border-t border-pure/10 pt-4 space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-platinum">
              Device Distribution
            </h4>
            {report.tech.devices.length === 0 ? (
              <p className="text-xs text-platinum/60">No device records yet.</p>
            ) : (
              report.tech.devices.map((d) => {
                const pct = Math.round((d.count / totalDevices) * 100);
                return (
                  <div key={d.device} className="space-y-1 text-xs">
                    <div className="flex justify-between capitalize">
                      <span className="text-pure">{d.device}</span>
                      <span className="font-mono text-gold">
                        {d.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-space overflow-hidden">
                      <div
                        className="h-full rounded-full bg-electric"
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Geographic World Map */}
      <WorldAnalyticsMap
        countries={report.geo.countries}
        cities={report.geo.cities}
      />

      {/* Page-Level Analytics Table */}
      <div className="glass-panel rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-pure">
              Page-Level Analytics
            </h3>
            <p className="text-xs text-platinum/70">
              Views, unique visitors, average time spent, entry/exit frequency, and bounce rates per route.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-platinum/20 bg-space/70 px-3 py-1.5 print:hidden">
            <Filter className="h-3.5 w-3.5 text-platinum/60" />
            <input
              type="text"
              value={pageFilter}
              onChange={(e) => setPageFilter(e.target.value)}
              placeholder="Filter page URL or title..."
              className="w-48 bg-transparent text-xs text-pure placeholder:text-platinum/45 focus:outline-none"
            />
          </div>
        </div>

        {/* Popular / Least / Entry / Exit highlights */}
        {report.pages.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="rounded-xl border border-pure/10 bg-midnight/45 p-3">
              <span className="text-[10px] font-mono uppercase text-emerald-300">
                Most Popular Page
              </span>
              <p className="mt-1 font-mono font-semibold text-pure truncate">
                {report.mostPopularPages[0]?.path || "—"}
              </p>
              <p className="text-[11px] text-platinum/65">
                {report.mostPopularPages[0]?.views ?? 0} views
              </p>
            </div>
            <div className="rounded-xl border border-pure/10 bg-midnight/45 p-3">
              <span className="text-[10px] font-mono uppercase text-amber-300">
                Least Visited Page
              </span>
              <p className="mt-1 font-mono font-semibold text-pure truncate">
                {report.leastVisitedPages[0]?.path || "—"}
              </p>
              <p className="text-[11px] text-platinum/65">
                {report.leastVisitedPages[0]?.views ?? 0} views
              </p>
            </div>
            <div className="rounded-xl border border-pure/10 bg-midnight/45 p-3">
              <span className="text-[10px] font-mono uppercase text-[#9bc0ff]">
                Top Entry Page
              </span>
              <p className="mt-1 font-mono font-semibold text-pure truncate">
                {report.entryPages[0]?.path || "—"}
              </p>
              <p className="text-[11px] text-platinum/65">
                {report.entryPages[0]?.entries ?? 0} entries
              </p>
            </div>
            <div className="rounded-xl border border-pure/10 bg-midnight/45 p-3">
              <span className="text-[10px] font-mono uppercase text-gold">
                Top Exit Page
              </span>
              <p className="mt-1 font-mono font-semibold text-pure truncate">
                {report.exitPages[0]?.path || "—"}
              </p>
              <p className="text-[11px] text-platinum/65">
                {report.exitPages[0]?.exits ?? 0} exits
              </p>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-pure/10 text-[11px] uppercase tracking-wider text-platinum/65">
                <th className="py-2.5 pr-4">
                  <button
                    type="button"
                    onClick={() => toggleSort("path")}
                    className="inline-flex items-center gap-1 hover:text-pure"
                  >
                    <span>Page URL / Title</span>
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                {(
                  [
                    { key: "views", label: "Views" },
                    { key: "uniqueVisitors", label: "Unique" },
                    { key: "avgTimeSec", label: "Avg Time" },
                    { key: "entries", label: "Entries" },
                    { key: "exits", label: "Exits" },
                    { key: "bounceRatePct", label: "Bounce" },
                  ] as const
                ).map((col) => (
                  <th key={col.key} className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className={`inline-flex items-center gap-1 hover:text-pure ${
                        sortBy === col.key ? "text-gold" : ""
                      }`}
                    >
                      <span>{col.label}</span>
                      <ArrowDownUp className="h-3 w-3" />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-pure/10">
              {report.pages.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-platinum/60">
                    No page metrics match your filter/date range yet.
                  </td>
                </tr>
              ) : (
                report.pages.map((p) => (
                  <tr key={p.path} className="hover:bg-pure/5">
                    <td className="py-2.5 pr-4">
                      <div className="font-mono font-semibold text-pure">
                        {p.path}
                      </div>
                      <div className="text-[11px] text-platinum/65 truncate max-w-xs">
                        {p.title}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-gold tabular-nums">
                      {p.views}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-pure tabular-nums">
                      {p.uniqueVisitors}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-platinum tabular-nums">
                      {formatDuration(p.avgTimeSec)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-platinum tabular-nums">
                      {p.entries}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-platinum tabular-nums">
                      {p.exits}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-platinum tabular-nums">
                      {p.bounceRatePct}%
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Traffic Sources, UTMs, & Tech Stack */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 glass-panel rounded-3xl p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-pure flex items-center gap-2">
            <Share2 className="h-4 w-4 text-electric" />
            <span>Traffic Sources & UTM Campaigns</span>
          </h3>

          {report.trafficSources.length === 0 ? (
            <p className="text-xs text-platinum/60 py-6 text-center">
              Traffic source breakdown populates as sessions arrive.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {report.trafficSources.map((src, idx) => {
                const pct = Math.max(
                  5,
                  Math.round((src.sessions / maxSourceSessions) * 100)
                );
                return (
                  <div
                    key={`${src.channel}-${src.source}-${idx}`}
                    className="rounded-xl border border-pure/10 bg-midnight/45 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-semibold text-pure">
                          {src.channel}
                        </span>
                        <span className="ml-2 font-mono text-[11px] text-[#9bc0ff]">
                          {src.source}
                        </span>
                        {src.campaign && (
                          <span className="ml-2 rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 text-[10px] text-gold">
                            utm: {src.campaign}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-gold shrink-0">
                        {src.sessions} sess · {src.views} views
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-space overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-electric to-gold"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {report.utmCampaigns.length > 0 && (
            <div className="border-t border-pure/10 pt-3">
              <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-gold">
                Tracked UTM Parameters
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="text-platinum/60 border-b border-pure/10">
                      <th className="py-1.5">utm_source</th>
                      <th className="py-1.5">utm_medium</th>
                      <th className="py-1.5">utm_campaign</th>
                      <th className="py-1.5 text-right">Sessions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-pure/10">
                    {report.utmCampaigns.map((u, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 font-mono text-pure">{u.source}</td>
                        <td className="py-1.5 font-mono text-platinum">{u.medium}</td>
                        <td className="py-1.5 font-mono text-gold">{u.campaign}</td>
                        <td className="py-1.5 text-right font-mono text-pure">{u.sessions}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 glass-panel rounded-3xl p-6 space-y-5">
          <h3 className="font-display text-lg font-bold text-pure flex items-center gap-2">
            <Laptop className="h-4 w-4 text-gold" />
            <span>Browsers, OS & Screen Resolutions</span>
          </h3>

          <div className="grid gap-4 sm:grid-cols-3 text-xs">
            <div className="space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#9bc0ff]">
                Browsers
              </h4>
              {report.tech.browsers.length === 0 ? (
                <p className="text-platinum/55">—</p>
              ) : (
                report.tech.browsers.map((b) => (
                  <div key={b.name} className="flex justify-between border-b border-pure/10 pb-1">
                    <span className="text-pure">{b.name}</span>
                    <span className="font-mono text-gold">{b.count}</span>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gold">
                Operating Systems
              </h4>
              {report.tech.operatingSystems.length === 0 ? (
                <p className="text-platinum/55">—</p>
              ) : (
                report.tech.operatingSystems.map((o) => (
                  <div key={o.name} className="flex justify-between border-b border-pure/10 pb-1">
                    <span className="text-pure">{o.name}</span>
                    <span className="font-mono text-electric">{o.count}</span>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                Resolutions
              </h4>
              {report.tech.resolutions.length === 0 ? (
                <p className="text-platinum/55">—</p>
              ) : (
                report.tech.resolutions.map((r) => (
                  <div key={r.resolution} className="flex justify-between border-b border-pure/10 pb-1">
                    <span className="font-mono text-pure">{r.resolution}</span>
                    <span className="font-mono text-platinum">{r.count}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Visitor Activity & Engagement (CTAs, Buttons, Outbound, Forms, Section Heatmap) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-pure flex items-center gap-2">
            <Activity className="h-4 w-4 text-gold" />
            <span>Most Engaged Website Sections</span>
          </h3>

          {report.engagement.sections.length === 0 ? (
            <p className="py-6 text-center text-xs text-platinum/60">
              Section scroll views & anchor interactions populate as visitors browse.
            </p>
          ) : (
            <div className="space-y-2.5">
              {report.engagement.sections.map((s) => {
                const score = s.views + s.interactions;
                const pct = Math.max(5, Math.round((score / maxSectionScore) * 100));
                return (
                  <div key={s.section} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-mono font-semibold text-pure">
                        #{s.section}
                      </span>
                      <span className="font-mono text-gold">
                        {s.views} views · {s.interactions} clicks
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-space overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-gold to-electric"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-pure flex items-center gap-2">
              <MousePointerClick className="h-4 w-4 text-electric" />
              <span>Tracked User Interactions</span>
            </h3>
            <div className="flex flex-wrap gap-2">
              {report.engagement.totalsByType.map((t) => (
                <span
                  key={t.eventType}
                  className="rounded-full border border-pure/15 bg-space/70 px-2.5 py-0.5 text-[10px] font-mono text-platinum"
                >
                  {t.eventType}: {t.count}
                </span>
              ))}
            </div>
          </div>

          {report.engagement.events.length === 0 ? (
            <p className="py-6 text-center text-xs text-platinum/60">
              Button clicks, CTA clicks, outbound links, form submissions, and downloads appear here automatically.
            </p>
          ) : (
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-pure/10 text-[10px] uppercase tracking-wider text-platinum/65">
                    <th className="py-2">Event</th>
                    <th className="py-2">Element / Action</th>
                    <th className="py-2">Page</th>
                    <th className="py-2 text-right">Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pure/10">
                  {report.engagement.events.map((ev, i) => (
                    <tr key={`${ev.eventType}-${ev.label}-${i}`}>
                      <td className="py-2 pr-2">
                        <span className="inline-flex items-center gap-1 rounded-full border border-electric/35 bg-electric/10 px-2 py-0.5 text-[10px] font-mono text-[#9bc0ff]">
                          {ev.eventType === "outbound_click" && (
                            <ExternalLink className="h-2.5 w-2.5" />
                          )}
                          {ev.eventType === "download" && (
                            <Download className="h-2.5 w-2.5" />
                          )}
                          {ev.eventType}
                        </span>
                      </td>
                      <td className="py-2 pr-2 font-medium text-pure max-w-[200px] truncate">
                        {ev.label}
                      </td>
                      <td className="py-2 pr-2 font-mono text-platinum/70">
                        {ev.path}
                      </td>
                      <td className="py-2 text-right font-mono font-bold text-gold tabular-nums">
                        {ev.count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
