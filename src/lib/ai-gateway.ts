import { createNeon } from "@neon/ai-sdk-provider";
import { generateText } from "ai";
import { getNeonAiGatewayEnv, isAiGatewayConfigured } from "@/lib/neon";

export interface GatewayModelEntry {
  id: string;
  name: string;
  ownedBy: string;
  enabled: boolean;
  unavailableReason?: string | null;
  recoveryUrl?: string | null;
}

export interface GatewayModelsResult {
  configured: boolean;
  totalCount: number;
  enabledModels: GatewayModelEntry[];
  unavailableReason: string | null;
  recoveryUrl: string | null;
  error?: string;
}

export type DraftTargetKind = "role" | "division" | "project";

export interface DraftRequestInput {
  kind: DraftTargetKind;
  model?: string;
  context: Record<string, string | undefined>;
}

const DEFAULT_GATEWAY_MODEL = "gpt-5-mini";

export async function listAiGatewayModels(): Promise<GatewayModelsResult> {
  if (!isAiGatewayConfigured()) {
    return {
      configured: false,
      totalCount: 0,
      enabledModels: [],
      unavailableReason: "not_configured",
      recoveryUrl: null,
    };
  }

  const { aiGateway } = getNeonAiGatewayEnv();
  try {
    const res = await fetch(`${aiGateway.baseUrl}/v1/models`, {
      headers: {
        Authorization: `Bearer ${aiGateway.apiKey}`,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return {
        configured: true,
        totalCount: 0,
        enabledModels: [],
        unavailableReason: `http_${res.status}`,
        recoveryUrl: null,
        error: text || `Gateway returned HTTP ${res.status}`,
      };
    }

    const json = (await res.json()) as {
      data?: Array<{
        id: string;
        name?: string;
        owned_by?: string;
        enabled?: boolean;
        unavailable_reason?: string | null;
        recovery_url?: string | null;
      }>;
    };

    const all = Array.isArray(json.data) ? json.data : [];
    const mapped: GatewayModelEntry[] = all.map((m) => ({
      id: m.id,
      name: m.name || m.id,
      ownedBy: m.owned_by || "unknown",
      enabled: Boolean(m.enabled),
      unavailableReason: m.unavailable_reason ?? null,
      recoveryUrl: m.recovery_url ?? null,
    }));

    const enabledModels = mapped.filter((m) => m.enabled);
    const firstBlocked = mapped.find((m) => !m.enabled);

    return {
      configured: true,
      totalCount: mapped.length,
      enabledModels,
      unavailableReason:
        enabledModels.length > 0
          ? null
          : firstBlocked?.unavailableReason ?? null,
      recoveryUrl:
        enabledModels.length > 0 ? null : firstBlocked?.recoveryUrl ?? null,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to reach Neon AI Gateway.";
    return {
      configured: true,
      totalCount: 0,
      enabledModels: [],
      unavailableReason: "unreachable",
      recoveryUrl: null,
      error: message,
    };
  }
}

function buildPromptForKind(input: DraftRequestInput): {
  system: string;
  prompt: string;
} {
  const ctx = input.context;

  if (input.kind === "role") {
    const groupLabel =
      ctx.category === "founder_ceo" ? "CEO & Founders" : "Employee";
    return {
      system:
        "You write crisp, authoritative corporate profile summaries for Navistara Groups. Output 2-3 clear sentences in plain text with no markdown headings or bullet points.",
      prompt: `Write a clear "What they do in the company" summary for this team member:\n- Name: ${ctx.name || "Team Member"}\n- Role Group: ${groupLabel}\n- Role / Designation: ${ctx.roleTitle || "Leadership / Specialist"}\n- Division / Department: ${ctx.department || "Navistara Groups"}\n- Existing draft notes: ${ctx.existing || "None"}`,
    };
  }

  if (input.kind === "division") {
    return {
      system:
        "You write concise, factual corporate division descriptions for Navistara Groups. Avoid exaggeration or unverified claims. Output 2-3 sentences in plain text.",
      prompt: `Write a concise description for this Navistara Groups division:\n- Division Name: ${ctx.name || "Division"}\n- Tagline: ${ctx.tagline || ""}\n- Existing notes: ${ctx.existing || "None"}`,
    };
  }

  return {
    system:
      "You write grounded, clear innovation initiative summaries for Navistara Groups. Keep claims strictly proportional to project status. Output 2-3 sentences in plain text.",
    prompt: `Write a concise summary for this Navistara Groups project:\n- Title: ${ctx.title || "Project"}\n- Subtitle: ${ctx.subtitle || ""}\n- Division: ${ctx.division || "Navistara Groups"}\n- Status: ${ctx.status || "Concept"}\n- Existing notes: ${ctx.existing || "None"}`,
  };
}

export async function draftAdminCopy(input: DraftRequestInput): Promise<{
  text: string;
  model: string;
}> {
  const { aiGateway } = getNeonAiGatewayEnv();
  const neonProvider = createNeon({
    apiKey: aiGateway.apiKey,
    baseURL: aiGateway.baseUrl,
  });

  const modelId = input.model?.trim() || DEFAULT_GATEWAY_MODEL;
  const { system, prompt } = buildPromptForKind(input);

  const result = await generateText({
    model: neonProvider(modelId),
    system,
    prompt,
  });

  return {
    text: result.text.trim(),
    model: modelId,
  };
}
