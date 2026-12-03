import { NextResponse } from "next/server";
import { isRealtimeConfigured } from "@/lib/neon";
import { sealPublicQueries } from "@/lib/realtime";

export const dynamic = "force-dynamic";

export async function POST() {
  if (!isRealtimeConfigured()) {
    return NextResponse.json(
      { ok: false, message: "Neon Realtime is not configured." },
      { status: 503 }
    );
  }

  try {
    const sealed = await sealPublicQueries();
    if (!sealed) {
      return NextResponse.json(
        { ok: false, message: "Realtime queries could not be sealed." },
        { status: 503 }
      );
    }

    return NextResponse.json(sealed, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    console.error("[neon-realtime] Failed to renew sealed queries:", err);
    return NextResponse.json(
      { ok: false, message: "Failed to renew sealed live queries." },
      { status: 500 }
    );
  }
}
