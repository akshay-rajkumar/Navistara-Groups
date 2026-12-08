export type AnalyticsDatePreset =
  | "today"
  | "yesterday"
  | "7d"
  | "30d"
  | "90d"
  | "this_month"
  | "last_month"
  | "this_year"
  | "custom";

export type AnalyticsEventType =
  | "page_view"
  | "heartbeat"
  | "session_end"
  | "button_click"
  | "nav_click"
  | "cta_click"
  | "outbound_click"
  | "form_submit"
  | "download"
  | "section_view"
  | "custom";

export type TrafficChannel =
  | "Direct"
  | "Google Search"
  | "Other Search"
  | "Social Media"
  | "Campaign"
  | "Referral"
  | "External Website";

export interface AnalyticsTrackPayload {
  eventType?: AnalyticsEventType;
  path: string;
  pageTitle?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  visitorId?: string;
  sessionId?: string;
  screenResolution?: string;
  timezone?: string;
  durationMs?: number;
  elementLabel?: string;
  targetUrl?: string;
}

export interface StoredAnalyticsEventV2 {
  id: string;
  eventType: AnalyticsEventType;
  path: string;
  pageTitle: string;
  referrer: string;
  userAgentType: "desktop" | "mobile" | "tablet";
  sessionHash: string;
  visitorId: string;
  sessionId: string;
  trafficChannel: TrafficChannel;
  trafficSource: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  browser: string;
  os: string;
  screenResolution: string;
  countryCode: string;
  country: string;
  region: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  durationMs: number;
  elementLabel: string;
  targetUrl: string;
  createdAt: string;
}

export interface StoredAnalyticsSession {
  id: string;
  visitorId: string;
  isReturning: boolean;
  entryPath: string;
  currentPath: string;
  exitPath: string;
  pageViews: number;
  eventsCount: number;
  trafficChannel: TrafficChannel;
  trafficSource: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  referrer: string;
  deviceType: "desktop" | "mobile" | "tablet";
  browser: string;
  os: string;
  screenResolution: string;
  countryCode: string;
  country: string;
  region: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  startedAt: string;
  lastSeenAt: string;
  endedAt: string | null;
  isActive: boolean;
}

export interface AnalyticsRealtimeSnapshot {
  activeVisitors: number;
  activeSessionsCount: number;
  livePageViewsLast30Min: number;
  inactivityTimeoutSec: number;
  serverTime: string;
  activeSessions: Array<{
    sessionId: string;
    currentPath: string;
    entryPath: string;
    countryCode: string;
    country: string;
    city: string;
    device: "desktop" | "mobile" | "tablet";
    browser: string;
    os: string;
    source: string;
    startedAt: string;
    lastSeenAt: string;
    pageViews: number;
    durationSec: number;
  }>;
  liveFeed: Array<{
    id: string;
    eventType: AnalyticsEventType;
    description: string;
    path: string;
    country: string;
    city: string;
    device: string;
    browser: string;
    createdAt: string;
  }>;
}

export interface AnalyticsSummaryKpis {
  totalVisitors: number;
  uniqueVisitors: number;
  totalPageViews: number;
  totalSessions: number;
  activeVisitors: number;
  visitorsToday: number;
  visitorsYesterday: number;
  visitorsThisWeek: number;
  visitorsThisMonth: number;
  visitorsThisYear: number;
  avgSessionDurationSec: number;
  avgPagesPerSession: number;
  bounceRatePct: number;
  returningVisitors: number;
  newVisitors: number;
}

export interface AnalyticsPageMetric {
  path: string;
  title: string;
  views: number;
  uniqueVisitors: number;
  avgTimeSec: number;
  entries: number;
  exits: number;
  bounceRatePct: number;
}

export interface AnalyticsDashboardReport {
  range: {
    preset: AnalyticsDatePreset;
    startDate: string;
    endDate: string;
    compareEnabled: boolean;
    compareStartDate: string | null;
    compareEndDate: string | null;
  };
  kpis: AnalyticsSummaryKpis;
  comparison: {
    uniqueVisitorsDeltaPct: number | null;
    pageViewsDeltaPct: number | null;
    sessionsDeltaPct: number | null;
    bounceRateDeltaPts: number | null;
    avgDurationDeltaPct: number | null;
  } | null;
  timeSeries: Array<{
    date: string;
    label: string;
    visitors: number;
    uniqueVisitors: number;
    views: number;
    newVisitors: number;
    returningVisitors: number;
  }>;
  pages: AnalyticsPageMetric[];
  mostPopularPages: AnalyticsPageMetric[];
  leastVisitedPages: AnalyticsPageMetric[];
  entryPages: AnalyticsPageMetric[];
  exitPages: AnalyticsPageMetric[];
  trafficSources: Array<{
    channel: string;
    source: string;
    medium: string;
    campaign: string;
    visitors: number;
    sessions: number;
    views: number;
  }>;
  utmCampaigns: Array<{
    source: string;
    medium: string;
    campaign: string;
    sessions: number;
    views: number;
  }>;
  geo: {
    countries: Array<{
      countryCode: string;
      country: string;
      visitors: number;
      views: number;
      lat: number | null;
      lng: number | null;
    }>;
    cities: Array<{
      country: string;
      region: string;
      city: string;
      visitors: number;
      views: number;
      lat: number | null;
      lng: number | null;
    }>;
  };
  tech: {
    devices: Array<{ device: string; count: number }>;
    browsers: Array<{ name: string; count: number }>;
    operatingSystems: Array<{ name: string; count: number }>;
    resolutions: Array<{ resolution: string; count: number }>;
  };
  engagement: {
    events: Array<{
      eventType: AnalyticsEventType;
      label: string;
      path: string;
      count: number;
    }>;
    sections: Array<{
      section: string;
      interactions: number;
      views: number;
    }>;
    totalsByType: Array<{ eventType: AnalyticsEventType; count: number }>;
  };
  realtime: AnalyticsRealtimeSnapshot;
}
