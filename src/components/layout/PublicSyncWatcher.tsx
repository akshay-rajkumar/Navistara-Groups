"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

const MIN_CHECK_INTERVAL_MS = 4000;
const VISIBLE_POLL_INTERVAL_MS = 30000;

/**
 * Watches the public CMS watermark endpoint when visitors return to an open tab
 * or periodically while active, refreshing Server Component data if the Admin Panel
 * published a newer change to Neon PostgreSQL.
 */
export function PublicSyncWatcher() {
  const pathname = usePathname();
  const router = useRouter();
  const baselineVersionRef = useRef<string | null>(null);
  const lastCheckAtRef = useRef<number>(0);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;

    let active = true;

    async function checkForUpdates(force = false) {
      if (!active || document.visibilityState === "hidden") return;
      const now = Date.now();
      if (!force && now - lastCheckAtRef.current < MIN_CHECK_INTERVAL_MS) return;
      lastCheckAtRef.current = now;

      try {
        const res = await fetch("/api/public-sync", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { ok?: boolean; version?: string };
        if (!data.ok || !data.version) return;

        if (baselineVersionRef.current === null) {
          baselineVersionRef.current = data.version;
          return;
        }
        if (data.version !== baselineVersionRef.current) {
          baselineVersionRef.current = data.version;
          router.refresh();
        }
      } catch {
        // Ignore transient offline errors
      }
    }

    void checkForUpdates(true);

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void checkForUpdates();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityOrFocus);
    window.addEventListener("focus", onVisibilityOrFocus);
    const intervalId = window.setInterval(() => {
      void checkForUpdates();
    }, VISIBLE_POLL_INTERVAL_MS);

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      window.removeEventListener("focus", onVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, [pathname, router]);

  return null;
}
