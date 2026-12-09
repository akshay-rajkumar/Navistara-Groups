import { NextRequest, NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/admin-auth";
import {
  draftAdminCopy,
  listAiGatewayModels,
  type DraftTargetKind,
} from "@/lib/ai-gateway";
import { isAiGatewayConfigured } from "@/lib/neon";

const ALLOWED_KINDS = new Set<DraftTargetKind>(["role", "division", "project"]);

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await requireAdminAccess(request, {
    permission: "manage_content",
    mutating: true,
  });
  if (!auth.ok) return auth.response;

  if (!isAiGatewayConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        code: "AI_GATEWAY_NOT_CONFIGURED",
        message: "Neon AI Gateway environment variables are not configured.",
      },
      { status: 503 }
    );
  }

  let body: {
    kind?: string;
    model?: string;
    context?: Record<string, string | undefined>;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const kind = body.kind as DraftTargetKind;
  if (!ALLOWED_KINDS.has(kind)) {
    return NextResponse.json(
      { ok: false, message: "Invalid draft target kind." },
      { status: 400 }
    );
  }

  try {
    const modelsStatus = await listAiGatewayModels();
    if (
      modelsStatus.enabledModels.length === 0 &&
      modelsStatus.unavailableReason === "paid_plan_required"
    ) {
      return NextResponse.json(
        {
          ok: false,
          code: "AI_GATEWAY_CREDITS_REQUIRED",
          message:
            "Neon AI Gateway is wired, but this organization needs prepaid AI Gateway credits before models can respond.",
          recoveryUrl: modelsStatus.recoveryUrl,
        },
        { status: 402 }
      );
    }

    const chosenModel =
      body.model?.trim() ||
      modelsStatus.enabledModels[0]?.id ||
      "gpt-5-mini";

    const result = await draftAdminCopy({
      kind,
      model: chosenModel,
      context: body.context ?? {},
    });

    return NextResponse.json({
      ok: true,
      text: result.text,
      model: result.model,
    });
  } catch (err) {
    console.error("[neon-ai-gateway] Draft failed:", err);
    const message =
      err instanceof Error
        ? err.message
        : "Neon AI Gateway request failed.";
    return NextResponse.json(
      {
        ok: false,
        code: "AI_GATEWAY_ERROR",
        message,
      },
      { status: 502 }
    );
  }
}
