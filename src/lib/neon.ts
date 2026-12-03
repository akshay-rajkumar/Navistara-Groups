import { parseEnv } from "@neon/env";
import neonConfig from "../../neon";

export interface NeonServiceStatus {
  postgresConfigured: boolean;
  realtimeConfigured: boolean;
  aiGatewayConfigured: boolean;
  branch: string | null;
  realtimePublicUrl: string | null;
}

export function getNeonPostgresEnv() {
  return parseEnv(neonConfig, ["DATABASE_URL"]);
}

export function getNeonDirectDatabaseUrl(): string | null {
  if (process.env.DATABASE_URL_UNPOOLED?.trim()) {
    return process.env.DATABASE_URL_UNPOOLED.trim();
  }
  if (process.env.DATABASE_URL?.trim()) {
    return process.env.DATABASE_URL.trim();
  }
  return null;
}

export function getNeonRealtimeEnv() {
  return parseEnv(neonConfig, ["NEON_REALTIME_URL", "NEON_REALTIME_SECRET"]);
}

export function getNeonAiGatewayEnv() {
  return parseEnv(neonConfig, [
    "NEON_AI_GATEWAY_BASE_URL",
    "NEON_AI_GATEWAY_TOKEN",
  ]);
}

export function isRealtimeConfigured(): boolean {
  return Boolean(
    process.env.DATABASE_URL?.trim() &&
      process.env.NEON_REALTIME_URL?.trim() &&
      process.env.NEON_REALTIME_SECRET?.trim()
  );
}

export function isAiGatewayConfigured(): boolean {
  return Boolean(
    process.env.NEON_AI_GATEWAY_BASE_URL?.trim() &&
      process.env.NEON_AI_GATEWAY_TOKEN?.trim()
  );
}

export function getNeonServiceStatus(): NeonServiceStatus {
  const realtimePublicUrl =
    process.env.NEXT_PUBLIC_NEON_REALTIME_URL?.trim() ||
    process.env.NEON_REALTIME_URL?.trim() ||
    null;

  return {
    postgresConfigured: Boolean(process.env.DATABASE_URL?.trim()),
    realtimeConfigured: isRealtimeConfigured(),
    aiGatewayConfigured: isAiGatewayConfigured(),
    branch: process.env.NEON_BRANCH?.trim() || null,
    realtimePublicUrl,
  };
}
