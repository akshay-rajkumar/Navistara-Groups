"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { AnalyticsEventType, AnalyticsTrackPayload } from "@/lib/analytics-types";

const SESSION_IDLE_MS = 30 * 60 * 1000;
const HEARTBEAT_INTERVAL_MS = 25 * 1000;
const DOWNLOAD_EXT_RE = /\.(pdf|docx?|xlsx?|pptx?|zip|csv|png|jpg|webp|mp4)$/i;

function isOptedOut(): boolean {
  if (typeof window === "undefined") return true;
  try {
    if (window.localStorage.getItem("navistara_analytics_optout") === "1") {
      return true;
    }
    if (window.localStorage.getItem("navistara_cookie_consent") === "declined") {
      return true;
    }
  } catch {
    // ignore storage access issues
  }
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.globalPrivacyControl === true || navigator.doNotTrack === "1") {
    return true;
  }
  return false;
}

function getOrCreateIds(): { visitorId: string; sessionId: string } {
  const randomId = () =>
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 20)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

  let visitorId = "";
  let sessionId = "";
  const now = Date.now();

  try {
    visitorId = window.localStorage.getItem("nv_vid") || "";
    if (!visitorId) {
      visitorId = `v_${randomId()}`;
      window.localStorage.setItem("nv_vid", visitorId);
    }

    const storedSid = window.sessionStorage.getItem("nv_sid") || "";
    const storedTs = Number(window.sessionStorage.getItem("nv_sid_ts") || 0);
    if (storedSid && now - storedTs < SESSION_IDLE_MS) {
      sessionId = storedSid;
    } else {
      sessionId = `s_${randomId()}`;
      window.sessionStorage.setItem("nv_sid", sessionId);
    }
    window.sessionStorage.setItem("nv_sid_ts", String(now));
  } catch {
    visitorId = visitorId || `v_${randomId()}`;
    sessionId = sessionId || `s_${randomId()}`;
  }

  return { visitorId, sessionId };
}

function sendBeaconEvent(payload: AnalyticsTrackPayload, preferBeacon = false) {
  const body = JSON.stringify(payload);
  if (preferBeacon && typeof navigator !== "undefined" && navigator.sendBeacon) {
    try {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/analytics/track", blob)) return;
    } catch {
      // fall back to keepalive fetch
    }
  }
  fetch("/api/analytics/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}

function TrackerInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedPathRef = useRef<string>("");
  const pageEnteredAtRef = useRef<number>(Date.now());
  const observedSectionsRef = useRef<Set<string>>(new Set());

  const queryStr = searchParams?.toString() || "";
  const fullPath = queryStr ? `${pathname}?${queryStr}` : pathname;

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    if (searchParams?.get("previewDraft") === "1") return;
    if (isOptedOut()) return;

    const { visitorId, sessionId } = getOrCreateIds();
    const timezone =
      typeof Intl !== "undefined"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : "";
    const screenResolution =
      typeof window !== "undefined"
        ? `${window.screen.width}x${window.screen.height}`
        : "";

    // Capture UTM parameters from URL into sessionStorage
    let utmSource = searchParams?.get("utm_source") || "";
    let utmMedium = searchParams?.get("utm_medium") || "";
    let utmCampaign = searchParams?.get("utm_campaign") || "";
    try {
      if (utmSource || utmMedium || utmCampaign) {
        window.sessionStorage.setItem(
          "nv_utm",
          JSON.stringify({ utmSource, utmMedium, utmCampaign })
        );
      } else {
        const saved = window.sessionStorage.getItem("nv_utm");
        if (saved) {
          const parsed = JSON.parse(saved);
          utmSource = parsed.utmSource || "";
          utmMedium = parsed.utmMedium || "";
          utmCampaign = parsed.utmCampaign || "";
        }
      }
    } catch {
      // ignore storage failure
    }

    const baseMeta = (): Omit<AnalyticsTrackPayload, "eventType" | "path"> => ({
      pageTitle: typeof document !== "undefined" ? document.title.slice(0, 140) : "",
      referrer: typeof document !== "undefined" ? document.referrer : "",
      utmSource,
      utmMedium,
      utmCampaign,
      visitorId,
      sessionId,
      screenResolution,
      timezone,
    });

    // Track unique page navigation
    if (lastTrackedPathRef.current !== fullPath) {
      // Send duration for previous route before switching
      if (lastTrackedPathRef.current) {
        const elapsed = Date.now() - pageEnteredAtRef.current;
        sendBeaconEvent(
          {
            ...baseMeta(),
            eventType: "heartbeat",
            path: lastTrackedPathRef.current.split("?")[0] || "/",
            durationMs: elapsed,
          },
          true
        );
      }

      lastTrackedPathRef.current = fullPath;
      pageEnteredAtRef.current = Date.now();

      sendBeaconEvent({
        ...baseMeta(),
        eventType: "page_view",
        path: pathname,
      });
    }

    // Active tab heartbeat
    const heartbeatTimer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      try {
        window.sessionStorage.setItem("nv_sid_ts", String(Date.now()));
      } catch {
        // ignore
      }
      sendBeaconEvent({
        ...baseMeta(),
        eventType: "heartbeat",
        path: pathname,
        durationMs: Date.now() - pageEnteredAtRef.current,
      });
    }, HEARTBEAT_INTERVAL_MS);

    // Exit / pagehide duration + session_end beacon
    const handlePageHide = () => {
      sendBeaconEvent(
        {
          ...baseMeta(),
          eventType: "session_end",
          path: pathname,
          durationMs: Date.now() - pageEnteredAtRef.current,
        },
        true
      );
    };

    // Safe click tracking (never reads form inputs or sensitive values)
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const actionable = target.closest("a, button") as HTMLElement | null;
      if (!actionable) return;
      if (
        actionable.closest("form") &&
        (actionable as HTMLButtonElement).type === "submit"
      ) {
        return; // form_submit handles submit buttons
      }

      const rawLabel =
        actionable.getAttribute("data-analytics-label") ||
        actionable.getAttribute("aria-label") ||
        actionable.textContent ||
        "";
      const elementLabel = rawLabel.replace(/\s+/g, " ").trim().slice(0, 80);
      if (!elementLabel) return;

      let eventType: AnalyticsEventType = "button_click";
      let targetUrl = "";

      if (actionable.tagName === "A") {
        const anchor = actionable as HTMLAnchorElement;
        const href = anchor.getAttribute("href") || "";
        targetUrl = href.slice(0, 200);
        if (DOWNLOAD_EXT_RE.test(href)) {
          eventType = "download";
        } else if (
          href.startsWith("http") &&
          !href.includes(window.location.host)
        ) {
          eventType = "outbound_click";
        } else if (actionable.closest("header, nav")) {
          eventType = "nav_click";
        } else {
          eventType = "cta_click";
        }
      } else if (
        actionable.getAttribute("data-analytics-cta") === "1" ||
        actionable.className.includes("bg-electric") ||
        actionable.className.includes("bg-gold")
      ) {
        eventType = "cta_click";
      }

      sendBeaconEvent({
        ...baseMeta(),
        eventType,
        path: pathname,
        elementLabel,
        targetUrl,
      });
    };

    // Form submission tracking (records ONLY form name/path, NEVER input values)
    const handleSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement | null;
      if (!form) return;
      const label =
        form.getAttribute("data-analytics-label") ||
        form.getAttribute("aria-label") ||
        form.id ||
        "Contact / Inquiry Form";
      sendBeaconEvent({
        ...baseMeta(),
        eventType: "form_submit",
        path: pathname,
        elementLabel: label.slice(0, 80),
      });
    };

    // Section engagement tracking via IntersectionObserver
    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const id = (entry.target as HTMLElement).id;
            if (!id || observedSectionsRef.current.has(`${pathname}:${id}`)) continue;
            observedSectionsRef.current.add(`${pathname}:${id}`);
            sendBeaconEvent({
              ...baseMeta(),
              eventType: "section_view",
              path: pathname,
              elementLabel: id,
            });
          }
        },
        { threshold: 0.35 }
      );
      document
        .querySelectorAll("section[id]")
        .forEach((el) => observer?.observe(el));
    }

    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("click", handleClick, { passive: true });
    document.addEventListener("submit", handleSubmit, { passive: true });

    return () => {
      window.clearInterval(heartbeatTimer);
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("click", handleClick);
      document.removeEventListener("submit", handleSubmit);
      observer?.disconnect();
    };
  }, [pathname, fullPath, searchParams]);

  return null;
}

export function AnalyticsTracker() {
  return (
    <Suspense fallback={null}>
      <TrackerInner />
    </Suspense>
  );
}
