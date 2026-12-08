import {
  createRealtime,
  rawSql,
  type SealedLiveQuery,
} from "@neon/realtime/server";
import {
  ensureDatabaseReady,
  getDatabaseName,
  getPublicCards,
  type ContactInquiry,
  type ManagedDivision,
  type ManagedProject,
  type ManagedRole,
} from "@/lib/db";
import {
  getNeonRealtimeEnv,
  getNeonServiceStatus,
  isRealtimeConfigured,
} from "@/lib/neon";

export interface SealedPublicQueries {
  divisions: SealedLiveQuery<ManagedDivision>;
  projects: SealedLiveQuery<ManagedProject>;
  roles: SealedLiveQuery<ManagedRole>;
}

export interface LivePublicCardsPayload {
  divisions: ManagedDivision[];
  projects: ManagedProject[];
  roles: ManagedRole[];
  realtimeUrl: string | null;
  sealedQueries: SealedPublicQueries | null;
}

export const publishedDivisionsQuery = rawSql<ManagedDivision>(
  `SELECT id, code, name, tagline, description, classifications, highlights,
     accent_hex AS "accentHex", icon_name AS "iconName", disclaimer,
     sort_order AS "sortOrder", is_published AS "isPublished"
   FROM ecosystem_divisions
   WHERE is_published = TRUE
   ORDER BY sort_order ASC, id ASC`
);

export const publishedProjectsQuery = rawSql<ManagedProject>(
  `SELECT id, title, subtitle, status, division, summary, objectives,
     timeline_label AS "timelineLabel", project_url AS "projectUrl",
     sort_order AS "sortOrder", is_published AS "isPublished"
   FROM innovation_projects
   WHERE is_published = TRUE
   ORDER BY sort_order ASC, id ASC`
);

export const publishedRolesQuery = rawSql<ManagedRole>(
  `SELECT id, name, role_title AS "roleTitle", category, department,
     responsibilities, photo_url AS "photoUrl", accent_hex AS "accentHex",
     sort_order AS "sortOrder", is_published AS "isPublished"
   FROM company_roles
   WHERE is_published = TRUE
   ORDER BY sort_order ASC, id ASC`
);

export const adminInquiriesQuery = rawSql<ContactInquiry>(
  `SELECT id, full_name AS "fullName", sender_email AS "senderEmail",
     phone, company_name AS "companyName", division, message,
     recipient_email AS "recipientEmail", email_status AS "emailStatus",
     email_error AS "emailError", status,
     to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "createdAt"
   FROM contact_inquiries
   ORDER BY created_at DESC
   LIMIT 200`
);

export async function sealAdminInquiriesQuery(): Promise<SealedLiveQuery<ContactInquiry> | null> {
  if (!isRealtimeConfigured()) return null;
  await ensureDatabaseReady();
  const realtime = getRealtimeServer();
  return realtime.seal({ query: adminInquiriesQuery });
}

export function getRealtimeServer() {
  const { realtime } = getNeonRealtimeEnv();
  return createRealtime({
    secret: realtime.secret,
    db: getDatabaseName(),
    debugMode: process.env.NODE_ENV !== "production",
  });
}

export async function sealPublicQueries(): Promise<SealedPublicQueries | null> {
  if (!isRealtimeConfigured()) return null;

  await ensureDatabaseReady();
  const realtime = getRealtimeServer();

  const [divisions, projects, roles] = await Promise.all([
    realtime.seal({ query: publishedDivisionsQuery }),
    realtime.seal({ query: publishedProjectsQuery }),
    realtime.seal({ query: publishedRolesQuery }),
  ]);

  return { divisions, projects, roles };
}

export async function loadLivePublicCards(): Promise<LivePublicCardsPayload> {
  const cards = await getPublicCards();
  const status = getNeonServiceStatus();

  if (
    cards.source !== "database" ||
    !status.realtimeConfigured ||
    !status.realtimePublicUrl
  ) {
    return {
      divisions: cards.divisions,
      projects: cards.projects,
      roles: cards.roles,
      realtimeUrl: null,
      sealedQueries: null,
    };
  }

  try {
    const sealedQueries = await sealPublicQueries();
    return {
      divisions: cards.divisions,
      projects: cards.projects,
      roles: cards.roles,
      realtimeUrl: status.realtimePublicUrl,
      sealedQueries,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[neon-realtime] Live queries disabled (${message}).`);
    return {
      divisions: cards.divisions,
      projects: cards.projects,
      roles: cards.roles,
      realtimeUrl: status.realtimePublicUrl,
      sealedQueries: null,
    };
  }
}
