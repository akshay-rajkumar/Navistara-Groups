import { NextRequest } from "next/server";
import { requireAdminAccess } from "@/lib/admin-auth";
import {
  queryRealtimeSnapshot,
  subscribeAnalyticsUpdates,
} from "@/lib/analytics-store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminAccess(request, {
    permission: "view_analytics",
  });
  if (!auth.ok) return auth.response;

  const timeoutRaw = Number(request.nextUrl.searchParams.get("timeout") || 120);
  const timeoutSec = Number.isFinite(timeoutRaw) ? timeoutRaw : 120;

  const encoder = new TextEncoder();
  let closed = false;
  let unsubscribe: (() => void) | null = null;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      const pushSnapshot = async () => {
        if (closed) return;
        try {
          const snapshot = await queryRealtimeSnapshot(timeoutSec);
          controller.enqueue(
            encoder.encode(`event: realtime\ndata: ${JSON.stringify(snapshot)}\n\n`)
          );
        } catch {
          // ignore transient stream query error
        }
      };

      await pushSnapshot();

      unsubscribe = subscribeAnalyticsUpdates(() => {
        if (closed || debounceTimer) return;
        debounceTimer = setTimeout(() => {
          debounceTimer = null;
          pushSnapshot();
        }, 250);
      });

      pollTimer = setInterval(pushSnapshot, 3500);

      request.signal.addEventListener("abort", () => {
        closed = true;
        if (unsubscribe) unsubscribe();
        if (pollTimer) clearInterval(pollTimer);
        if (debounceTimer) clearTimeout(debounceTimer);
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
    cancel() {
      closed = true;
      if (unsubscribe) unsubscribe();
      if (pollTimer) clearInterval(pollTimer);
      if (debounceTimer) clearTimeout(debounceTimer);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
