import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import type {
  AnalyticsDashboardReport,
  AnalyticsDatePreset,
  AnalyticsEventType,
  AnalyticsPageMetric,
  AnalyticsRealtimeSnapshot,
  AnalyticsTrackPayload,
  StoredAnalyticsEventV2,
  StoredAnalyticsSession,
  TrafficChannel,
} from "@/lib/analytics-types";
import {
  getDbPool,
  isDatabaseConfigured,
  readLocalStore,
  writeLocalStore,
} from "@/lib/db";

const BOT_UA_RE =
  /bot\b|crawl|spider|slurp|mediapartners|facebookexternalhit|whatsapp|telegrambot|discordbot|linkedinbot|pinterest|ahrefsbot|semrushbot|mj12bot|dotbot|petalbot|bytespider|applebot|duckduckbot|bingpreview|headlesschrome|lighthouse|curl\/|wget\/|python-requests|axios\/|postmanruntime|insomnia\//i;

const PRIVATE_IP_RE =
  /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc00:|fd00:|fe80:|unknown$)/i;

const COUNTRY_COORDS: Record<string, { name: string; lat: number; lng: number }> = {
  US: { name: "United States", lat: 39.8, lng: -98.6 },
  IN: { name: "India", lat: 20.6, lng: 78.9 },
  GB: { name: "United Kingdom", lat: 55.4, lng: -3.4 },
  CA: { name: "Canada", lat: 56.1, lng: -106.3 },
  DE: { name: "Germany", lat: 51.2, lng: 10.4 },
  FR: { name: "France", lat: 46.2, lng: 2.2 },
  AU: { name: "Australia", lat: -25.3, lng: 133.8 },
  SG: { name: "Singapore", lat: 1.35, lng: 103.82 },
  AE: { name: "United Arab Emirates", lat: 23.4, lng: 53.8 },
  JP: { name: "Japan", lat: 36.2, lng: 138.2 },
  BR: { name: "Brazil", lat: -14.2, lng: -51.9 },
  NL: { name: "Netherlands", lat: 52.1, lng: 5.3 },
  SE: { name: "Sweden", lat: 60.1, lng: 18.6 },
  CH: { name: "Switzerland", lat: 46.8, lng: 8.2 },
  ID: { name: "Indonesia", lat: -0.8, lng: 113.9 },
  ZA: { name: "South Africa", lat: -30.6, lng: 22.9 },
  LOC: { name: "Local Network", lat: 13.08, lng: 80.27 },
};

interface GeoCacheEntry {
  countryCode: string;
  country: string;
  region: string;
  city: string;
  lat: number | null;
  lng: number | null;
  expiresAt: number;
}

type AnalyticsListener = () => void;

declare global {
  // eslint-disable-next-line no-var
  var __navistaraGeoCache: Map<string, GeoCacheEntry> | undefined;
  // eslint-disable-next-line no-var
  var __navistaraAnalyticsListeners: Set<AnalyticsListener> | undefined;
  // eslint-disable-next-line no-var
  var __navistaraRecentPageViews: Map<string, number> | undefined;
}

function getGeoCache() {
  if (!globalThis.__navistaraGeoCache) {
    globalThis.__navistaraGeoCache = new Map();
  }
  return globalThis.__navistaraGeoCache;
}

function getListeners() {
  if (!globalThis.__navistaraAnalyticsListeners) {
    globalThis.__navistaraAnalyticsListeners = new Set();
  }
  return globalThis.__navistaraAnalyticsListeners;
}

function getRecentPageViewsMap() {
  if (!globalThis.__navistaraRecentPageViews) {
    globalThis.__navistaraRecentPageViews = new Map();
  }
  return globalThis.__navistaraRecentPageViews;
}

export function subscribeAnalyticsUpdates(listener: AnalyticsListener): () => void {
  const set = getListeners();
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}

export function emitAnalyticsUpdate(): void {
  for (const listener of getListeners()) {
    try {
      listener();
    } catch {
      // ignore subscriber callback error
    }
  }
}

export function isLikelyBot(ua: string): boolean {
  if (!ua || ua.trim().length < 8) return true;
  return BOT_UA_RE.test(ua);
}

export function parseUserAgent(uaRaw: string): {
  device: "desktop" | "mobile" | "tablet";
  browser: string;
  os: string;
} {
  const ua = uaRaw || "";
  const lower = ua.toLowerCase();

  const device: "desktop" | "mobile" | "tablet" =
    /ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(lower)
      ? "tablet"
      : /mobi|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(lower)
      ? "mobile"
      : "desktop";

  let browser = "Other";
  if (/edg\//i.test(ua)) browser = "Edge";
  else if (/opr\/|opera/i.test(ua)) browser = "Opera";
  else if (/samsungbrowser/i.test(ua)) browser = "Samsung Internet";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else if (/chrome|crios/i.test(ua) && !/edg\//i.test(ua)) browser = "Chrome";
  else if (/safari/i.test(ua) && !/chrome|crios|android/i.test(ua)) browser = "Safari";

  let os = "Other";
  if (/windows nt/i.test(ua)) os = "Windows";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/cros/i.test(ua)) os = "ChromeOS";
  else if (/linux/i.test(ua)) os = "Linux";

  return { device, browser, os };
}

export function classifyTrafficSource(input: {
  referrer: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  siteHost: string;
}): { channel: TrafficChannel; source: string } {
  const utmSrc = input.utmSource.trim();
  const utmMed = input.utmMedium.trim();
  const utmCmp = input.utmCampaign.trim();

  if (utmSrc || utmCmp) {
    return {
      channel: "Campaign",
      source: utmSrc || utmMed || "campaign",
    };
  }

  const ref = input.referrer.trim();
  if (!ref) {
    return { channel: "Direct", source: "(direct)" };
  }

  try {
    const parsed = new URL(ref);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const cleanSiteHost = input.siteHost.toLowerCase().replace(/^www\./, "").split(":")[0];
    if (!host || host === cleanSiteHost || host === "localhost" || host === "127.0.0.1") {
      return { channel: "Direct", source: "(direct)" };
    }
    if (/(^|\.)google\./.test(host)) {
      return { channel: "Google Search", source: host };
    }
    if (/bing\.|duckduckgo\.|yahoo\.|yandex\.|baidu\.|ecosia\./.test(host)) {
      return { channel: "Other Search", source: host };
    }
    if (
      /facebook\.|fb\.com|instagram\.|linkedin\.|twitter\.|x\.com|t\.co|youtube\.|youtu\.be|tiktok\.|reddit\.|pinterest\.|threads\.net/.test(
        host
      )
    ) {
      return { channel: "Social Media", source: host };
    }
    return { channel: "Referral", source: host };
  } catch {
    return { channel: "External Website", source: ref.slice(0, 80) };
  }
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    "unknown"
  );
}

function safeDecodeHeader(raw: string | null): string {
  const val = (raw || "").trim();
  if (!val) return "";
  try {
    return decodeURIComponent(val);
  } catch {
    return val;
  }
}

export async function resolveVisitorGeo(
  request: NextRequest,
  timezone?: string
): Promise<{
  countryCode: string;
  country: string;
  region: string;
  city: string;
  lat: number | null;
  lng: number | null;
}> {
  // 1. Check reverse proxy / CDN geo headers first
  const hdrCountryCode = (
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    request.headers.get("x-geo-country") ||
    ""
  )
    .trim()
    .toUpperCase();

  if (hdrCountryCode && hdrCountryCode !== "XX" && hdrCountryCode !== "T1") {
    const known = COUNTRY_COORDS[hdrCountryCode];
    const latRaw = Number(request.headers.get("x-vercel-ip-latitude"));
    const lngRaw = Number(request.headers.get("x-vercel-ip-longitude"));
    return {
      countryCode: hdrCountryCode,
      country: known?.name || hdrCountryCode,
      region: safeDecodeHeader(
        request.headers.get("x-vercel-ip-country-region")
      ).slice(0, 80),
      city: safeDecodeHeader(request.headers.get("x-vercel-ip-city")).slice(
        0,
        80
      ),
      lat: Number.isFinite(latRaw) ? latRaw : known?.lat ?? null,
      lng: Number.isFinite(lngRaw) ? lngRaw : known?.lng ?? null,
    };
  }

  // 2. For public IPs without proxy headers, use privacy-safe hashed-IP Geo cache
  const rawIp = getClientIp(request);
  if (!PRIVATE_IP_RE.test(rawIp)) {
    const ipKey = crypto.createHash("sha256").update(rawIp).digest("hex").slice(0, 24);
    const cache = getGeoCache();
    const cached = cache.get(ipKey);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        countryCode: cached.countryCode,
        country: cached.country,
        region: cached.region,
        city: cached.city,
        lat: cached.lat,
        lng: cached.lng,
      };
    }

    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 1100);
      const res = await fetch(
        `https://ipwho.is/${encodeURIComponent(rawIp)}?fields=success,country,country_code,region,city,latitude,longitude`,
        { signal: ctrl.signal, cache: "no-store" }
      );
      clearTimeout(timer);
      if (res.ok) {
        const geo = (await res.json()) as {
          success?: boolean;
          country?: string;
          country_code?: string;
          region?: string;
          city?: string;
          latitude?: number;
          longitude?: number;
        };
        if (geo.success && geo.country_code) {
          const entry: GeoCacheEntry = {
            countryCode: geo.country_code.slice(0, 8).toUpperCase(),
            country: (geo.country || geo.country_code).slice(0, 80),
            region: (geo.region || "").slice(0, 80),
            city: (geo.city || "").slice(0, 80),
            lat: typeof geo.latitude === "number" ? geo.latitude : null,
            lng: typeof geo.longitude === "number" ? geo.longitude : null,
            expiresAt: Date.now() + 12 * 3600 * 1000,
          };
          if (cache.size > 1000) cache.clear();
          cache.set(ipKey, entry);
          return entry;
        }
      }
    } catch {
      // ignore timeout/network failure cleanly
    }
  }

  // 3. Fallback for localhost / private networks without inventing fake countries
  const tzCity = timezone?.includes("/")
    ? timezone.split("/").pop()?.replace(/_/g, " ") || "Localhost"
    : "Localhost";
  return {
    countryCode: "LOC",
    country: "Local Network",
    region: timezone || "Local",
    city: tzCity,
    lat: null,
    lng: null,
  };
}

function makeEventId(): string {
  return `evt-${crypto.randomUUID().slice(0, 14)}`;
}

async function insertAnalyticsEventRow(
  pool: Awaited<ReturnType<typeof getDbPool>>,
  evt: StoredAnalyticsEventV2
): Promise<void> {
  await pool.query(
    `
    INSERT INTO analytics_events (
      id, path, referrer, user_agent_type, session_hash, event_type,
      visitor_id, session_id, page_title, traffic_channel, traffic_source,
      utm_source, utm_medium, utm_campaign, browser, os, screen_resolution,
      country_code, country, region, city, latitude, longitude, duration_ms,
      element_label, target_url, created_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,NOW())
    `,
    [
      evt.id,
      evt.path,
      evt.referrer,
      evt.userAgentType,
      evt.sessionHash,
      evt.eventType,
      evt.visitorId,
      evt.sessionId,
      evt.pageTitle,
      evt.trafficChannel,
      evt.trafficSource,
      evt.utmSource,
      evt.utmMedium,
      evt.utmCampaign,
      evt.browser,
      evt.os,
      evt.screenResolution,
      evt.countryCode,
      evt.country,
      evt.region,
      evt.city,
      evt.latitude,
      evt.longitude,
      evt.durationMs,
      evt.elementLabel,
      evt.targetUrl,
    ]
  );
}

export async function ingestAnalyticsEvent(input: {
  payload: AnalyticsTrackPayload;
  userAgent: string;
  siteHost: string;
  geo: {
    countryCode: string;
    country: string;
    region: string;
    city: string;
    lat: number | null;
    lng: number | null;
  };
  fallbackSessionHash: string;
}): Promise<{ recorded: boolean; deduplicated?: boolean }> {
  const p = input.payload;
  const eventType: AnalyticsEventType = p.eventType || "page_view";
  const path = (p.path || "/").trim().slice(0, 200) || "/";
  const visitorId = (p.visitorId || input.fallbackSessionHash).trim().slice(0, 64);
  const sessionId = (p.sessionId || input.fallbackSessionHash).trim().slice(0, 64);
  const { device, browser, os } = parseUserAgent(input.userAgent);
  const traffic = classifyTrafficSource({
    referrer: p.referrer || "",
    utmSource: p.utmSource || "",
    utmMedium: p.utmMedium || "",
    utmCampaign: p.utmCampaign || "",
    siteHost: input.siteHost,
  });

  // Prevent accidental duplicate page_view within 1.5s for the same session & path
  if (eventType === "page_view") {
    const dedupMap = getRecentPageViewsMap();
    const dedupKey = `${sessionId}:${path}`;
    const prevTs = dedupMap.get(dedupKey);
    const now = Date.now();
    if (prevTs && now - prevTs < 1500) {
      return { recorded: false, deduplicated: true };
    }
    if (dedupMap.size > 4000) dedupMap.clear();
    dedupMap.set(dedupKey, now);
  }

  const nowIso = new Date().toISOString();
  const rawDuration = Number(p.durationMs);
  const durationMs = Math.max(
    0,
    Math.min(3600_000, Number.isFinite(rawDuration) ? Math.round(rawDuration) : 0)
  );

  const evt: StoredAnalyticsEventV2 = {
    id: makeEventId(),
    eventType,
    path,
    pageTitle: (p.pageTitle || "").trim().slice(0, 140),
    referrer: (p.referrer || "").trim().slice(0, 300),
    userAgentType: device,
    sessionHash: sessionId,
    visitorId,
    sessionId,
    trafficChannel: traffic.channel,
    trafficSource: traffic.source,
    utmSource: (p.utmSource || "").trim().slice(0, 80),
    utmMedium: (p.utmMedium || "").trim().slice(0, 80),
    utmCampaign: (p.utmCampaign || "").trim().slice(0, 120),
    browser,
    os,
    screenResolution: (p.screenResolution || "").trim().slice(0, 24),
    countryCode: input.geo.countryCode,
    country: input.geo.country,
    region: input.geo.region,
    city: input.geo.city,
    latitude: input.geo.lat,
    longitude: input.geo.lng,
    durationMs,
    elementLabel: (p.elementLabel || "").trim().slice(0, 120),
    targetUrl: (p.targetUrl || "").trim().slice(0, 240),
    createdAt: nowIso,
  };

  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const sessions = [...(store.analyticsSessions ?? [])];
    const eventsV2 = [...(store.analyticsEventsV2 ?? [])];
    const legacyEvents = [...(store.analyticsEvents ?? [])];

    const existingIdx = sessions.findIndex((s) => s.id === sessionId);
    const hadPriorVisitorSession = sessions.some(
      (s) => s.visitorId === visitorId && s.id !== sessionId
    );

    if (existingIdx >= 0) {
      const cur = sessions[existingIdx];
      sessions[existingIdx] = {
        ...cur,
        currentPath: path,
        exitPath: path,
        pageViews:
          eventType === "page_view" ? cur.pageViews + 1 : cur.pageViews,
        eventsCount: cur.eventsCount + (eventType === "heartbeat" ? 0 : 1),
        lastSeenAt: nowIso,
        endedAt: eventType === "session_end" ? nowIso : null,
        isActive: eventType !== "session_end",
      };
    } else {
      sessions.unshift({
        id: sessionId,
        visitorId,
        isReturning: hadPriorVisitorSession,
        entryPath: path,
        currentPath: path,
        exitPath: path,
        pageViews: eventType === "page_view" ? 1 : 0,
        eventsCount: 1,
        trafficChannel: traffic.channel,
        trafficSource: traffic.source,
        utmSource: evt.utmSource,
        utmMedium: evt.utmMedium,
        utmCampaign: evt.utmCampaign,
        referrer: evt.referrer,
        deviceType: device,
        browser,
        os,
        screenResolution: evt.screenResolution,
        countryCode: evt.countryCode,
        country: evt.country,
        region: evt.region,
        city: evt.city,
        latitude: evt.latitude,
        longitude: evt.longitude,
        startedAt: nowIso,
        lastSeenAt: nowIso,
        endedAt: eventType === "session_end" ? nowIso : null,
        isActive: eventType !== "session_end",
      });
    }

    if (eventType !== "heartbeat") {
      eventsV2.unshift(evt);
    } else if (durationMs > 0) {
      const prevIdx = eventsV2.findIndex(
        (e) => e.sessionId === sessionId && e.eventType === "page_view" && e.path === path
      );
      if (prevIdx >= 0) {
        eventsV2[prevIdx] = {
          ...eventsV2[prevIdx],
          durationMs: Math.max(eventsV2[prevIdx].durationMs, durationMs),
        };
      }
    }

    if (eventType === "page_view") {
      legacyEvents.unshift({
        id: evt.id,
        path: evt.path,
        referrer: evt.referrer,
        userAgentType: device,
        sessionHash: sessionId,
        createdAt: nowIso,
      });
    }

    store.analyticsSessions = sessions.slice(0, 5000);
    store.analyticsEventsV2 = eventsV2.slice(0, 15000);
    store.analyticsEvents = legacyEvents.slice(0, 5000);
    writeLocalStore(store);
    emitAnalyticsUpdate();
    return { recorded: true };
  }

  try {
    const pool = await getDbPool();

    const priorRes = await pool.query(
      `SELECT EXISTS(SELECT 1 FROM analytics_sessions WHERE visitor_id = $1 AND id <> $2) AS returning`,
      [visitorId, sessionId]
    );
    const isReturning = Boolean(priorRes.rows[0]?.returning);

    await pool.query(
      `
      INSERT INTO analytics_sessions (
        id, visitor_id, is_returning, entry_path, current_path, exit_path,
        page_views, events_count, traffic_channel, traffic_source,
        utm_source, utm_medium, utm_campaign, referrer, device_type,
        browser, os, screen_resolution, country_code, country, region, city,
        latitude, longitude, started_at, last_seen_at, ended_at, is_active
      )
      VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,NOW(),NOW(),
        CASE WHEN $25 = 'session_end' THEN NOW() ELSE NULL END,
        $25 <> 'session_end'
      )
      ON CONFLICT (id) DO UPDATE SET
        current_path = CASE WHEN EXCLUDED.current_path <> '' THEN EXCLUDED.current_path ELSE analytics_sessions.current_path END,
        exit_path = CASE WHEN EXCLUDED.exit_path <> '' THEN EXCLUDED.exit_path ELSE analytics_sessions.exit_path END,
        page_views = analytics_sessions.page_views + CASE WHEN $25 = 'page_view' THEN 1 ELSE 0 END,
        events_count = analytics_sessions.events_count + CASE WHEN $25 = 'heartbeat' THEN 0 ELSE 1 END,
        last_seen_at = NOW(),
        ended_at = CASE WHEN $25 = 'session_end' THEN NOW() ELSE NULL END,
        is_active = ($25 <> 'session_end')
      `,
      [
        sessionId,
        visitorId,
        isReturning,
        path,
        path,
        path,
        eventType === "page_view" ? 1 : 0,
        1,
        traffic.channel,
        traffic.source,
        evt.utmSource,
        evt.utmMedium,
        evt.utmCampaign,
        evt.referrer,
        device,
        browser,
        os,
        evt.screenResolution,
        evt.countryCode,
        evt.country,
        evt.region,
        evt.city,
        evt.latitude,
        evt.longitude,
        eventType,
      ]
    );

    if (eventType === "heartbeat" || eventType === "session_end") {
      if (durationMs > 0) {
        await pool.query(
          `
          UPDATE analytics_events
          SET duration_ms = GREATEST(duration_ms, $3)
          WHERE id = (
            SELECT id FROM analytics_events
            WHERE session_id = $1 AND path = $2 AND event_type = 'page_view'
            ORDER BY created_at DESC LIMIT 1
          )
          `,
          [sessionId, path, durationMs]
        );
      }
      if (eventType === "session_end") {
        await insertAnalyticsEventRow(pool, evt);
      }
    } else {
      await insertAnalyticsEventRow(pool, evt);
    }

    emitAnalyticsUpdate();
    return { recorded: true };
  } catch (err) {
    console.warn("[analytics] Failed to record event:", err);
    return { recorded: false };
  }
}

export function resolveDateWindow(
  preset: AnalyticsDatePreset,
  customStart?: string | null,
  customEnd?: string | null,
  tzOffsetMinutes = 0
): { start: Date; end: Date; prevStart: Date; prevEnd: Date } {
  // Align day boundaries to user's timezone offset safely
  const offsetMs = Math.max(-720, Math.min(840, tzOffsetMinutes)) * 60_000;
  const localNow = new Date(Date.now() - offsetMs);
  const startOfLocalDay = (d: Date) =>
    new Date(
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0) +
        offsetMs
    );
  const endOfLocalDay = (d: Date) =>
    new Date(
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999) +
        offsetMs
    );

  const todayStart = startOfLocalDay(localNow);
  const todayEnd = endOfLocalDay(localNow);
  const dayMs = 86_400_000;

  let start = new Date(todayStart.getTime() - 29 * dayMs);
  let end = todayEnd;

  if (preset === "today") {
    start = todayStart;
    end = todayEnd;
  } else if (preset === "yesterday") {
    start = new Date(todayStart.getTime() - dayMs);
    end = new Date(todayStart.getTime() - 1);
  } else if (preset === "7d") {
    start = new Date(todayStart.getTime() - 6 * dayMs);
  } else if (preset === "30d") {
    start = new Date(todayStart.getTime() - 29 * dayMs);
  } else if (preset === "90d") {
    start = new Date(todayStart.getTime() - 89 * dayMs);
  } else if (preset === "this_month") {
    start = new Date(
      Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), 1, 0, 0, 0, 0) +
        offsetMs
    );
  } else if (preset === "last_month") {
    const firstThisMonth = Date.UTC(
      localNow.getUTCFullYear(),
      localNow.getUTCMonth(),
      1,
      0,
      0,
      0,
      0
    );
    start = new Date(
      Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth() - 1, 1, 0, 0, 0, 0) +
        offsetMs
    );
    end = new Date(firstThisMonth + offsetMs - 1);
  } else if (preset === "this_year") {
    start = new Date(
      Date.UTC(localNow.getUTCFullYear(), 0, 1, 0, 0, 0, 0) + offsetMs
    );
  } else if (preset === "custom" && customStart && customEnd) {
    const s = new Date(`${customStart}T00:00:00.000Z`);
    const e = new Date(`${customEnd}T23:59:59.999Z`);
    const maxSpanMs = 366 * dayMs;
    if (Number.isFinite(s.getTime()) && Number.isFinite(e.getTime()) && s <= e) {
      const clampedStart =
        e.getTime() - s.getTime() > maxSpanMs
          ? new Date(e.getTime() - maxSpanMs)
          : s;
      start = new Date(clampedStart.getTime() + offsetMs);
      end = new Date(e.getTime() + offsetMs);
    }
  }

  const spanMs = Math.max(dayMs, end.getTime() - start.getTime() + 1);
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(start.getTime() - spanMs);
  return { start, end, prevStart, prevEnd };
}

function describeEvent(e: {
  eventType: AnalyticsEventType;
  path: string;
  elementLabel: string;
  country: string;
  city: string;
}): string {
  const loc =
    e.city && e.city !== "Localhost"
      ? `${e.city}, ${e.country}`
      : e.country !== "Unknown"
      ? e.country
      : "Visitor";
  switch (e.eventType) {
    case "page_view":
      return `${loc} viewed ${e.path}`;
    case "cta_click":
      return `${loc} clicked CTA "${e.elementLabel || "Action"}" on ${e.path}`;
    case "nav_click":
      return `${loc} clicked navigation "${e.elementLabel || e.path}"`;
    case "button_click":
      return `${loc} clicked button "${e.elementLabel || "Button"}" on ${e.path}`;
    case "outbound_click":
      return `${loc} opened external link "${e.elementLabel || "Link"}"`;
    case "form_submit":
      return `${loc} submitted form on ${e.path}`;
    case "download":
      return `${loc} downloaded "${e.elementLabel || "File"}"`;
    case "section_view":
      return `${loc} viewed section "${e.elementLabel || e.path}"`;
    case "session_end":
      return `${loc} left ${e.path}`;
    default:
      return `${loc} triggered ${e.eventType} on ${e.path}`;
  }
}

export async function queryRealtimeSnapshot(
  inactivityTimeoutSec = 120
): Promise<AnalyticsRealtimeSnapshot> {
  const timeout = Math.max(30, Math.min(1800, inactivityTimeoutSec));
  const cutoffMs = Date.now() - timeout * 1000;
  const min30Ms = Date.now() - 30 * 60 * 1000;

  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const sessions = store.analyticsSessions ?? [];
    const events = store.analyticsEventsV2 ?? [];

    const active = sessions.filter(
      (s) =>
        s.isActive &&
        !s.endedAt &&
        new Date(s.lastSeenAt).getTime() >= cutoffMs
    );
    const activeVisitors = new Set(active.map((s) => s.visitorId)).size;
    const liveViews = events.filter(
      (e) =>
        e.eventType === "page_view" &&
        new Date(e.createdAt).getTime() >= min30Ms
    ).length;

    return {
      activeVisitors,
      activeSessionsCount: active.length,
      livePageViewsLast30Min: liveViews,
      inactivityTimeoutSec: timeout,
      serverTime: new Date().toISOString(),
      activeSessions: active.slice(0, 30).map((s) => ({
        sessionId: s.id.slice(0, 10),
        currentPath: s.currentPath,
        entryPath: s.entryPath,
        countryCode: s.countryCode,
        country: s.country,
        city: s.city,
        device: s.deviceType,
        browser: s.browser,
        os: s.os,
        source: s.trafficSource,
        startedAt: s.startedAt,
        lastSeenAt: s.lastSeenAt,
        pageViews: s.pageViews,
        durationSec: Math.max(
          0,
          Math.round(
            (new Date(s.lastSeenAt).getTime() - new Date(s.startedAt).getTime()) /
              1000
          )
        ),
      })),
      liveFeed: events.slice(0, 30).map((e) => ({
        id: e.id,
        eventType: e.eventType,
        description: describeEvent(e),
        path: e.path,
        country: e.country,
        city: e.city,
        device: e.userAgentType,
        browser: e.browser,
        createdAt: e.createdAt,
      })),
    };
  }

  const pool = await getDbPool();
  const [activeRes, views30Res, feedRes] = await Promise.all([
    pool.query(
      `
      SELECT id, visitor_id, current_path, entry_path, country_code, country,
             city, device_type, browser, os, traffic_source, started_at,
             last_seen_at, page_views
      FROM analytics_sessions
      WHERE is_active = TRUE
        AND ended_at IS NULL
        AND last_seen_at >= NOW() - ($1::int * INTERVAL '1 second')
      ORDER BY last_seen_at DESC
      LIMIT 40
      `,
      [timeout]
    ),
    pool.query(`
      SELECT COUNT(*)::int AS cnt
      FROM analytics_events
      WHERE event_type = 'page_view' AND created_at >= NOW() - INTERVAL '30 minutes'
    `),
    pool.query(`
      SELECT id, event_type, path, element_label, country, city, user_agent_type, browser, created_at
      FROM analytics_events
      WHERE event_type <> 'heartbeat'
      ORDER BY created_at DESC
      LIMIT 35
    `),
  ]);

  const activeVisitors = new Set(
    activeRes.rows.map((r) => String(r.visitor_id))
  ).size;

  return {
    activeVisitors,
    activeSessionsCount: activeRes.rows.length,
    livePageViewsLast30Min: Number(views30Res.rows[0]?.cnt ?? 0),
    inactivityTimeoutSec: timeout,
    serverTime: new Date().toISOString(),
    activeSessions: activeRes.rows.map((r) => {
      const startedMs = new Date(String(r.started_at)).getTime();
      const lastSeenMs = new Date(String(r.last_seen_at)).getTime();
      return {
        sessionId: String(r.id).slice(0, 10),
        currentPath: String(r.current_path),
        entryPath: String(r.entry_path),
        countryCode: String(r.country_code || ""),
        country: String(r.country || "Unknown"),
        city: String(r.city || ""),
        device: (r.device_type as "desktop" | "mobile" | "tablet") || "desktop",
        browser: String(r.browser || "Unknown"),
        os: String(r.os || "Unknown"),
        source: String(r.traffic_source || "(direct)"),
        startedAt: new Date(String(r.started_at)).toISOString(),
        lastSeenAt: new Date(String(r.last_seen_at)).toISOString(),
        pageViews: Number(r.page_views ?? 1),
        durationSec: Math.max(0, Math.round((lastSeenMs - startedMs) / 1000)),
      };
    }),
    liveFeed: feedRes.rows.map((r) => {
      const et = (r.event_type as AnalyticsEventType) || "page_view";
      const obj = {
        eventType: et,
        path: String(r.path),
        elementLabel: String(r.element_label || ""),
        country: String(r.country || "Unknown"),
        city: String(r.city || ""),
      };
      return {
        id: String(r.id),
        eventType: et,
        description: describeEvent(obj),
        path: obj.path,
        country: obj.country,
        city: obj.city,
        device: String(r.user_agent_type || "desktop"),
        browser: String(r.browser || "Unknown"),
        createdAt: new Date(String(r.created_at)).toISOString(),
      };
    }),
  };
}

function pctDelta(cur: number, prev: number): number | null {
  if (prev === 0) return cur > 0 ? 100 : null;
  return Math.round(((cur - prev) / prev) * 100);
}

function aggregateInMemory(
  sessions: StoredAnalyticsSession[],
  events: StoredAnalyticsEventV2[],
  startMs: number,
  endMs: number,
  tzOffsetMinutes: number
) {
  const rangeSessions = sessions.filter((s) => {
    const t = new Date(s.startedAt).getTime();
    return t >= startMs && t <= endMs;
  });
  const rangeEvents = events.filter((e) => {
    const t = new Date(e.createdAt).getTime();
    return t >= startMs && t <= endMs;
  });
  const pageViewEvents = rangeEvents.filter((e) => e.eventType === "page_view");

  const uniqueVisitorSet = new Set(rangeSessions.map((s) => s.visitorId));
  const returningSet = new Set(
    rangeSessions.filter((s) => s.isReturning).map((s) => s.visitorId)
  );
  const newSet = new Set(
    [...uniqueVisitorSet].filter((id) => !returningSet.has(id))
  );

  const totalSessions = rangeSessions.length;
  const totalPageViews =
    pageViewEvents.length ||
    rangeSessions.reduce((acc, s) => acc + s.pageViews, 0);

  const totalDurSec = rangeSessions.reduce((acc, s) => {
    const dur = Math.max(
      0,
      (new Date(s.lastSeenAt).getTime() - new Date(s.startedAt).getTime()) /
        1000
    );
    return acc + dur;
  }, 0);

  const bounces = rangeSessions.filter((s) => s.pageViews <= 1).length;
  const avgDurationSec = totalSessions > 0 ? Math.round(totalDurSec / totalSessions) : 0;
  const avgPagesPerSession =
    totalSessions > 0 ? Number((totalPageViews / totalSessions).toFixed(2)) : 0;
  const bounceRatePct =
    totalSessions > 0 ? Math.round((bounces / totalSessions) * 100) : 0;

  // Time series buckets (hourly if <= 2 days, else daily)
  const offsetMs = tzOffsetMinutes * 60_000;
  const spanHours = (endMs - startMs) / 3600_000;
  const hourly = spanHours <= 48.5;

  const bucketMap = new Map<
    string,
    {
      label: string;
      visitors: number;
      visitorIds: Set<string>;
      views: number;
      newIds: Set<string>;
      retIds: Set<string>;
    }
  >();

  if (hourly) {
    const cur = new Date(startMs);
    while (cur.getTime() <= endMs) {
      const local = new Date(cur.getTime() - offsetMs);
      const key = local.toISOString().slice(0, 13);
      const label = `${String(local.getUTCHours()).padStart(2, "0")}:00`;
      bucketMap.set(key, {
        label,
        visitors: 0,
        visitorIds: new Set(),
        views: 0,
        newIds: new Set(),
        retIds: new Set(),
      });
      cur.setUTCHours(cur.getUTCHours() + 1);
    }
  } else {
    const cur = new Date(startMs);
    while (cur.getTime() <= endMs) {
      const local = new Date(cur.getTime() - offsetMs);
      const key = local.toISOString().slice(0, 10);
      bucketMap.set(key, {
        label: key.slice(5),
        visitors: 0,
        visitorIds: new Set(),
        views: 0,
        newIds: new Set(),
        retIds: new Set(),
      });
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  }

  for (const s of rangeSessions) {
    const local = new Date(new Date(s.startedAt).getTime() - offsetMs);
    const key = hourly
      ? local.toISOString().slice(0, 13)
      : local.toISOString().slice(0, 10);
    const b = bucketMap.get(key);
    if (b) {
      b.visitors += 1;
      b.visitorIds.add(s.visitorId);
      if (s.isReturning) b.retIds.add(s.visitorId);
      else b.newIds.add(s.visitorId);
    }
  }

  for (const e of pageViewEvents) {
    const local = new Date(new Date(e.createdAt).getTime() - offsetMs);
    const key = hourly
      ? local.toISOString().slice(0, 13)
      : local.toISOString().slice(0, 10);
    const b = bucketMap.get(key);
    if (b) b.views += 1;
  }

  const timeSeries = [...bucketMap.entries()].map(([date, b]) => ({
    date,
    label: b.label,
    visitors: b.visitors,
    uniqueVisitors: b.visitorIds.size,
    views: b.views,
    newVisitors: b.newIds.size,
    returningVisitors: b.retIds.size,
  }));

  // Page metrics
  const pageMap = new Map<
    string,
    {
      title: string;
      views: number;
      visitors: Set<string>;
      durSum: number;
      durCount: number;
      entries: number;
      exits: number;
      bounces: number;
    }
  >();

  const ensurePage = (path: string) => {
    let cur = pageMap.get(path);
    if (!cur) {
      cur = {
        title: path === "/" ? "Home" : path.replace(/^\//, ""),
        views: 0,
        visitors: new Set(),
        durSum: 0,
        durCount: 0,
        entries: 0,
        exits: 0,
        bounces: 0,
      };
      pageMap.set(path, cur);
    }
    return cur;
  };

  for (const e of pageViewEvents) {
    const cur = ensurePage(e.path);
    if (e.pageTitle) cur.title = e.pageTitle;
    cur.views += 1;
    cur.visitors.add(e.visitorId);
    if (e.durationMs > 0) {
      cur.durSum += e.durationMs / 1000;
      cur.durCount += 1;
    }
  }

  for (const s of rangeSessions) {
    const ent = ensurePage(s.entryPath);
    ent.entries += 1;
    if (s.pageViews <= 1) ent.bounces += 1;
    const ext = ensurePage(s.exitPath);
    ext.exits += 1;
  }

  const pages: AnalyticsPageMetric[] = [...pageMap.entries()].map(
    ([path, p]) => ({
      path,
      title: p.title,
      views: p.views,
      uniqueVisitors: p.visitors.size,
      avgTimeSec: p.durCount > 0 ? Math.round(p.durSum / p.durCount) : 0,
      entries: p.entries,
      exits: p.exits,
      bounceRatePct: p.entries > 0 ? Math.round((p.bounces / p.entries) * 100) : 0,
    })
  );

  // Traffic Sources & UTM Campaigns
  const srcMap = new Map<
    string,
    {
      channel: string;
      source: string;
      medium: string;
      campaign: string;
      visitors: Set<string>;
      sessions: number;
      views: number;
    }
  >();

  const utmMap = new Map<
    string,
    { source: string; medium: string; campaign: string; sessions: number; views: number }
  >();

  for (const s of rangeSessions) {
    const key = `${s.trafficChannel}|${s.trafficSource}|${s.utmMedium}|${s.utmCampaign}`;
    let cur = srcMap.get(key);
    if (!cur) {
      cur = {
        channel: s.trafficChannel,
        source: s.trafficSource,
        medium: s.utmMedium,
        campaign: s.utmCampaign,
        visitors: new Set(),
        sessions: 0,
        views: 0,
      };
      srcMap.set(key, cur);
    }
    cur.sessions += 1;
    cur.views += s.pageViews;
    cur.visitors.add(s.visitorId);

    if (s.utmSource || s.utmMedium || s.utmCampaign) {
      const uKey = `${s.utmSource}|${s.utmMedium}|${s.utmCampaign}`;
      const u = utmMap.get(uKey) ?? {
        source: s.utmSource || "(not set)",
        medium: s.utmMedium || "(not set)",
        campaign: s.utmCampaign || "(not set)",
        sessions: 0,
        views: 0,
      };
      u.sessions += 1;
      u.views += s.pageViews;
      utmMap.set(uKey, u);
    }
  }

  // Geo & Tech
  const countryMap = new Map<
    string,
    { countryCode: string; country: string; visitors: Set<string>; views: number; lat: number | null; lng: number | null }
  >();
  const cityMap = new Map<
    string,
    { country: string; region: string; city: string; visitors: Set<string>; views: number; lat: number | null; lng: number | null }
  >();
  const deviceMap = new Map<string, number>();
  const browserMap = new Map<string, number>();
  const osMap = new Map<string, number>();
  const resMap = new Map<string, number>();

  for (const s of rangeSessions) {
    const cc = s.countryCode || "LOC";
    const cName = s.country || "Local Network";
    const coords = COUNTRY_COORDS[cc];
    const cEntry = countryMap.get(cc) ?? {
      countryCode: cc,
      country: cName,
      visitors: new Set(),
      views: 0,
      lat: s.latitude ?? coords?.lat ?? null,
      lng: s.longitude ?? coords?.lng ?? null,
    };
    cEntry.visitors.add(s.visitorId);
    cEntry.views += s.pageViews;
    countryMap.set(cc, cEntry);

    const cityKey = `${cName}|${s.region}|${s.city}`;
    const ciEntry = cityMap.get(cityKey) ?? {
      country: cName,
      region: s.region || "",
      city: s.city || "Unknown",
      visitors: new Set(),
      views: 0,
      lat: s.latitude ?? coords?.lat ?? null,
      lng: s.longitude ?? coords?.lng ?? null,
    };
    ciEntry.visitors.add(s.visitorId);
    ciEntry.views += s.pageViews;
    cityMap.set(cityKey, ciEntry);

    deviceMap.set(s.deviceType, (deviceMap.get(s.deviceType) ?? 0) + 1);
    browserMap.set(s.browser || "Other", (browserMap.get(s.browser || "Other") ?? 0) + 1);
    osMap.set(s.os || "Other", (osMap.get(s.os || "Other") ?? 0) + 1);
    if (s.screenResolution) {
      resMap.set(s.screenResolution, (resMap.get(s.screenResolution) ?? 0) + 1);
    }
  }

  // Engagement events
  const interactionMap = new Map<
    string,
    { eventType: AnalyticsEventType; label: string; path: string; count: number }
  >();
  const sectionMap = new Map<string, { interactions: number; views: number }>();
  const typeTotals = new Map<AnalyticsEventType, number>();

  for (const e of rangeEvents) {
    if (e.eventType === "heartbeat") continue;
    typeTotals.set(e.eventType, (typeTotals.get(e.eventType) ?? 0) + 1);

    if (e.eventType === "section_view") {
      const sec = e.elementLabel || e.path;
      const s = sectionMap.get(sec) ?? { interactions: 0, views: 0 };
      s.views += 1;
      sectionMap.set(sec, s);
    } else if (e.eventType !== "page_view" && e.eventType !== "session_end") {
      const iKey = `${e.eventType}|${e.elementLabel}|${e.path}`;
      const cur = interactionMap.get(iKey) ?? {
        eventType: e.eventType,
        label: e.elementLabel || e.eventType,
        path: e.path,
        count: 0,
      };
      cur.count += 1;
      interactionMap.set(iKey, cur);

      if (e.targetUrl.includes("#")) {
        const secName = e.targetUrl.split("#")[1];
        if (secName) {
          const s = sectionMap.get(secName) ?? { interactions: 0, views: 0 };
          s.interactions += 1;
          sectionMap.set(secName, s);
        }
      }
    }
  }

  return {
    summary: {
      totalVisitors: totalSessions,
      uniqueVisitors: uniqueVisitorSet.size,
      totalPageViews,
      totalSessions,
      avgSessionDurationSec: avgDurationSec,
      avgPagesPerSession,
      bounceRatePct,
      returningVisitors: returningSet.size,
      newVisitors: newSet.size,
    },
    timeSeries,
    pages,
    trafficSources: [...srcMap.values()]
      .sort((a, b) => b.sessions - a.sessions)
      .map((s) => ({
        channel: s.channel,
        source: s.source,
        medium: s.medium,
        campaign: s.campaign,
        visitors: s.visitors.size,
        sessions: s.sessions,
        views: s.views,
      })),
    utmCampaigns: [...utmMap.values()].sort((a, b) => b.sessions - a.sessions),
    countries: [...countryMap.values()]
      .sort((a, b) => b.visitors.size - a.visitors.size)
      .map((c) => ({
        countryCode: c.countryCode,
        country: c.country,
        visitors: c.visitors.size,
        views: c.views,
        lat: c.lat,
        lng: c.lng,
      })),
    cities: [...cityMap.values()]
      .sort((a, b) => b.visitors.size - a.visitors.size)
      .slice(0, 25)
      .map((c) => ({
        country: c.country,
        region: c.region,
        city: c.city,
        visitors: c.visitors.size,
        views: c.views,
        lat: c.lat,
        lng: c.lng,
      })),
    devices: [...deviceMap.entries()].map(([device, count]) => ({ device, count })),
    browsers: [...browserMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count })),
    operatingSystems: [...osMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count })),
    resolutions: [...resMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([resolution, count]) => ({ resolution, count })),
    engagementEvents: [...interactionMap.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 25),
    engagementSections: [...sectionMap.entries()]
      .map(([section, s]) => ({
        section,
        interactions: s.interactions,
        views: s.views,
      }))
      .sort((a, b) => b.views + b.interactions - (a.views + a.interactions)),
    totalsByType: [...typeTotals.entries()].map(([eventType, count]) => ({
      eventType,
      count,
    })),
  };
}

export async function queryAnalyticsReport(options: {
  preset?: AnalyticsDatePreset;
  startDate?: string | null;
  endDate?: string | null;
  compare?: boolean;
  inactivityTimeoutSec?: number;
  pageFilter?: string;
  sortBy?: keyof AnalyticsPageMetric;
  sortDir?: "asc" | "desc";
  tzOffsetMinutes?: number;
}): Promise<AnalyticsDashboardReport> {
  const preset = options.preset || "30d";
  const tzOffset = options.tzOffsetMinutes ?? 0;
  const timeoutSec = options.inactivityTimeoutSec ?? 120;
  const { start, end, prevStart, prevEnd } = resolveDateWindow(
    preset,
    options.startDate,
    options.endDate,
    tzOffset
  );

  // Lifecycle windows for fixed KPI cards (today, yesterday, this week, this month, this year)
  const todayWin = resolveDateWindow("today", null, null, tzOffset);
  const yestWin = resolveDateWindow("yesterday", null, null, tzOffset);
  const weekWin = resolveDateWindow("7d", null, null, tzOffset);
  const monthWin = resolveDateWindow("this_month", null, null, tzOffset);
  const yearWin = resolveDateWindow("this_year", null, null, tzOffset);

  let sessions: StoredAnalyticsSession[] = [];
  let events: StoredAnalyticsEventV2[] = [];

  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    sessions = store.analyticsSessions ?? [];
    events = store.analyticsEventsV2 ?? [];
  } else {
    const pool = await getDbPool();
    const earliest = new Date(
      Math.min(prevStart.getTime(), yearWin.start.getTime())
    );
    const [sessRes, evtRes] = await Promise.all([
      pool.query(
        `SELECT * FROM analytics_sessions WHERE started_at >= $1 ORDER BY started_at DESC LIMIT 20000`,
        [earliest.toISOString()]
      ),
      pool.query(
        `SELECT * FROM analytics_events WHERE created_at >= $1 AND event_type <> 'heartbeat' ORDER BY created_at DESC LIMIT 40000`,
        [earliest.toISOString()]
      ),
    ]);

    sessions = sessRes.rows.map((r) => ({
      id: String(r.id),
      visitorId: String(r.visitor_id),
      isReturning: Boolean(r.is_returning),
      entryPath: String(r.entry_path || "/"),
      currentPath: String(r.current_path || "/"),
      exitPath: String(r.exit_path || "/"),
      pageViews: Number(r.page_views ?? 1),
      eventsCount: Number(r.events_count ?? 1),
      trafficChannel: (r.traffic_channel as TrafficChannel) || "Direct",
      trafficSource: String(r.traffic_source || "(direct)"),
      utmSource: String(r.utm_source || ""),
      utmMedium: String(r.utm_medium || ""),
      utmCampaign: String(r.utm_campaign || ""),
      referrer: String(r.referrer || ""),
      deviceType: (r.device_type as "desktop" | "mobile" | "tablet") || "desktop",
      browser: String(r.browser || "Unknown"),
      os: String(r.os || "Unknown"),
      screenResolution: String(r.screen_resolution || ""),
      countryCode: String(r.country_code || ""),
      country: String(r.country || "Unknown"),
      region: String(r.region || ""),
      city: String(r.city || ""),
      latitude: r.latitude !== null && r.latitude !== undefined ? Number(r.latitude) : null,
      longitude: r.longitude !== null && r.longitude !== undefined ? Number(r.longitude) : null,
      startedAt: new Date(String(r.started_at)).toISOString(),
      lastSeenAt: new Date(String(r.last_seen_at)).toISOString(),
      endedAt: r.ended_at ? new Date(String(r.ended_at)).toISOString() : null,
      isActive: Boolean(r.is_active),
    }));

    events = evtRes.rows.map((r) => ({
      id: String(r.id),
      eventType: (r.event_type as AnalyticsEventType) || "page_view",
      path: String(r.path || "/"),
      pageTitle: String(r.page_title || ""),
      referrer: String(r.referrer || ""),
      userAgentType:
        (r.user_agent_type as "desktop" | "mobile" | "tablet") || "desktop",
      sessionHash: String(r.session_hash || ""),
      visitorId: String(r.visitor_id || r.session_hash || ""),
      sessionId: String(r.session_id || r.session_hash || ""),
      trafficChannel: (r.traffic_channel as TrafficChannel) || "Direct",
      trafficSource: String(r.traffic_source || "(direct)"),
      utmSource: String(r.utm_source || ""),
      utmMedium: String(r.utm_medium || ""),
      utmCampaign: String(r.utm_campaign || ""),
      browser: String(r.browser || "Unknown"),
      os: String(r.os || "Unknown"),
      screenResolution: String(r.screen_resolution || ""),
      countryCode: String(r.country_code || ""),
      country: String(r.country || "Unknown"),
      region: String(r.region || ""),
      city: String(r.city || ""),
      latitude: r.latitude !== null && r.latitude !== undefined ? Number(r.latitude) : null,
      longitude: r.longitude !== null && r.longitude !== undefined ? Number(r.longitude) : null,
      durationMs: Number(r.duration_ms ?? 0),
      elementLabel: String(r.element_label || ""),
      targetUrl: String(r.target_url || ""),
      createdAt: new Date(String(r.created_at)).toISOString(),
    }));
  }

  const currentAgg = aggregateInMemory(
    sessions,
    events,
    start.getTime(),
    end.getTime(),
    tzOffset
  );

  const countUniqueInWindow = (wStart: Date, wEnd: Date) =>
    new Set(
      sessions
        .filter((s) => {
          const t = new Date(s.startedAt).getTime();
          return t >= wStart.getTime() && t <= wEnd.getTime();
        })
        .map((s) => s.visitorId)
    ).size;

  const realtime = await queryRealtimeSnapshot(timeoutSec);

  let comparison: AnalyticsDashboardReport["comparison"] = null;
  if (options.compare) {
    const prevAgg = aggregateInMemory(
      sessions,
      events,
      prevStart.getTime(),
      prevEnd.getTime(),
      tzOffset
    );
    comparison = {
      uniqueVisitorsDeltaPct: pctDelta(
        currentAgg.summary.uniqueVisitors,
        prevAgg.summary.uniqueVisitors
      ),
      pageViewsDeltaPct: pctDelta(
        currentAgg.summary.totalPageViews,
        prevAgg.summary.totalPageViews
      ),
      sessionsDeltaPct: pctDelta(
        currentAgg.summary.totalSessions,
        prevAgg.summary.totalSessions
      ),
      bounceRateDeltaPts:
        prevAgg.summary.totalSessions > 0
          ? currentAgg.summary.bounceRatePct - prevAgg.summary.bounceRatePct
          : null,
      avgDurationDeltaPct: pctDelta(
        currentAgg.summary.avgSessionDurationSec,
        prevAgg.summary.avgSessionDurationSec
      ),
    };
  }

  // Page filtering & sorting
  const filterQ = (options.pageFilter || "").trim().toLowerCase();
  const filteredPages = filterQ
    ? currentAgg.pages.filter(
        (p) =>
          p.path.toLowerCase().includes(filterQ) ||
          p.title.toLowerCase().includes(filterQ)
      )
    : currentAgg.pages;

  const sortField = options.sortBy || "views";
  const sortDir = options.sortDir || "desc";
  const sortedPages = [...filteredPages].sort((a, b) => {
    const av = a[sortField];
    const bv = b[sortField];
    if (typeof av === "string" && typeof bv === "string") {
      return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    }
    const diff = Number(av) - Number(bv);
    return sortDir === "asc" ? diff : -diff;
  });

  const byViewsDesc = [...currentAgg.pages].sort((a, b) => b.views - a.views);

  return {
    range: {
      preset,
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
      compareEnabled: Boolean(options.compare),
      compareStartDate: options.compare ? prevStart.toISOString().slice(0, 10) : null,
      compareEndDate: options.compare ? prevEnd.toISOString().slice(0, 10) : null,
    },
    kpis: {
      ...currentAgg.summary,
      activeVisitors: realtime.activeVisitors,
      visitorsToday: countUniqueInWindow(todayWin.start, todayWin.end),
      visitorsYesterday: countUniqueInWindow(yestWin.start, yestWin.end),
      visitorsThisWeek: countUniqueInWindow(weekWin.start, weekWin.end),
      visitorsThisMonth: countUniqueInWindow(monthWin.start, monthWin.end),
      visitorsThisYear: countUniqueInWindow(yearWin.start, yearWin.end),
    },
    comparison,
    timeSeries: currentAgg.timeSeries,
    pages: sortedPages,
    mostPopularPages: byViewsDesc.slice(0, 5),
    leastVisitedPages: [...byViewsDesc].reverse().slice(0, 5),
    entryPages: [...currentAgg.pages]
      .filter((p) => p.entries > 0)
      .sort((a, b) => b.entries - a.entries)
      .slice(0, 5),
    exitPages: [...currentAgg.pages]
      .filter((p) => p.exits > 0)
      .sort((a, b) => b.exits - a.exits)
      .slice(0, 5),
    trafficSources: currentAgg.trafficSources,
    utmCampaigns: currentAgg.utmCampaigns,
    geo: {
      countries: currentAgg.countries,
      cities: currentAgg.cities,
    },
    tech: {
      devices: currentAgg.devices,
      browsers: currentAgg.browsers,
      operatingSystems: currentAgg.operatingSystems,
      resolutions: currentAgg.resolutions,
    },
    engagement: {
      events: currentAgg.engagementEvents,
      sections: currentAgg.engagementSections,
      totalsByType: currentAgg.totalsByType,
    },
    realtime,
  };
}

function csvCell(val: unknown): string {
  const raw = String(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildAnalyticsCsv(report: AnalyticsDashboardReport): string {
  const lines: string[] = [];
  lines.push("Navistara Website Analytics Report");
  lines.push(`Date Range,${report.range.startDate} to ${report.range.endDate} (${report.range.preset})`);
  lines.push("");
  lines.push("Summary KPIs,Value");
  const k = report.kpis;
  lines.push(`Active Visitors,${k.activeVisitors}`);
  lines.push(`Total Visitors (Sessions),${k.totalVisitors}`);
  lines.push(`Unique Visitors,${k.uniqueVisitors}`);
  lines.push(`Total Page Views,${k.totalPageViews}`);
  lines.push(`Visitors Today,${k.visitorsToday}`);
  lines.push(`Visitors Yesterday,${k.visitorsYesterday}`);
  lines.push(`Visitors This Week,${k.visitorsThisWeek}`);
  lines.push(`Visitors This Month,${k.visitorsThisMonth}`);
  lines.push(`Visitors This Year,${k.visitorsThisYear}`);
  lines.push(`Avg Session Duration (s),${k.avgSessionDurationSec}`);
  lines.push(`Avg Pages Per Session,${k.avgPagesPerSession}`);
  lines.push(`Bounce Rate (%),${k.bounceRatePct}`);
  lines.push(`New Visitors,${k.newVisitors}`);
  lines.push(`Returning Visitors,${k.returningVisitors}`);
  lines.push("");

  lines.push("Page Path,Page Title,Views,Unique Visitors,Avg Time (s),Entries,Exits,Bounce Rate (%)");
  for (const p of report.pages) {
    lines.push(
      [
        csvCell(p.path),
        csvCell(p.title),
        p.views,
        p.uniqueVisitors,
        p.avgTimeSec,
        p.entries,
        p.exits,
        p.bounceRatePct,
      ].join(",")
    );
  }
  lines.push("");

  lines.push("Traffic Channel,Source,Medium,Campaign,Visitors,Sessions,Views");
  for (const t of report.trafficSources) {
    lines.push(
      [
        csvCell(t.channel),
        csvCell(t.source),
        csvCell(t.medium),
        csvCell(t.campaign),
        t.visitors,
        t.sessions,
        t.views,
      ].join(",")
    );
  }
  lines.push("");

  lines.push("Country,Country Code,Visitors,Views");
  for (const c of report.geo.countries) {
    lines.push([csvCell(c.country), csvCell(c.countryCode), c.visitors, c.views].join(","));
  }

  return lines.join("\n");
}
