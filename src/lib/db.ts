import { Pool } from "pg";
import {
  COMPANY_CONFIG,
  type BusinessDivision,
  type DivisionClassification,
  type InnovationProject,
  type ProjectStatus,
} from "@/config/company";

export interface ManagedDivision extends BusinessDivision {
  sortOrder: number;
  isPublished: boolean;
  updatedBy?: string | null;
  updatedAt?: string | null;
}

export interface ManagedProject extends InnovationProject {
  sortOrder: number;
  isPublished: boolean;
  updatedBy?: string | null;
  updatedAt?: string | null;
}

export interface CardsPayload {
  divisions: ManagedDivision[];
  projects: ManagedProject[];
  dbConfigured: boolean;
  source: "database" | "defaults";
}

declare global {
  // eslint-disable-next-line no-var
  var __navistaraPgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __navistaraSchemaReady: boolean | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  if (!globalThis.__navistaraPgPool) {
    const isLocalhost =
      connectionString.includes("localhost") ||
      connectionString.includes("127.0.0.1");
    globalThis.__navistaraPgPool = new Pool({
      connectionString,
      max: 5,
      ssl: isLocalhost ? false : { rejectUnauthorized: false },
    });
  }

  return globalThis.__navistaraPgPool;
}

async function ensureSchema(pool: Pool): Promise<void> {
  if (globalThis.__navistaraSchemaReady) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS cms_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS ecosystem_divisions (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      description TEXT NOT NULL,
      classifications JSONB NOT NULL DEFAULT '[]'::jsonb,
      highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
      accent_hex TEXT NOT NULL DEFAULT '#397BFF',
      icon_name TEXT NOT NULL DEFAULT 'Cpu',
      disclaimer TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_published BOOLEAN NOT NULL DEFAULT TRUE,
      updated_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS innovation_projects (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Concept',
      division TEXT NOT NULL,
      summary TEXT NOT NULL,
      objectives JSONB NOT NULL DEFAULT '[]'::jsonb,
      timeline_label TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_published BOOLEAN NOT NULL DEFAULT TRUE,
      updated_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // Seed initial cards strictly once on a brand-new database
  const seedFlag = await pool.query(
    `SELECT value FROM cms_meta WHERE key = 'seeded_v1'`
  );
  if (seedFlag.rowCount === 0) {
    await seedDefaultsInternal(pool, "system-initial-seed", false);
    await pool.query(
      `INSERT INTO cms_meta (key, value) VALUES ('seeded_v1', 'true') ON CONFLICT (key) DO NOTHING`
    );
  }

  globalThis.__navistaraSchemaReady = true;
}

async function seedDefaultsInternal(
  pool: Pool,
  actorEmail: string,
  overwrite: boolean
): Promise<void> {
  for (let i = 0; i < COMPANY_CONFIG.divisions.length; i++) {
    const d = COMPANY_CONFIG.divisions[i];
    await pool.query(
      `
      INSERT INTO ecosystem_divisions (
        id, code, name, tagline, description, classifications, highlights,
        accent_hex, icon_name, disclaimer, sort_order, is_published, updated_by, updated_at
      )
      VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10,$11,TRUE,$12,NOW())
      ON CONFLICT (id) DO ${
        overwrite
          ? `UPDATE SET
              code = EXCLUDED.code,
              name = EXCLUDED.name,
              tagline = EXCLUDED.tagline,
              description = EXCLUDED.description,
              classifications = EXCLUDED.classifications,
              highlights = EXCLUDED.highlights,
              accent_hex = EXCLUDED.accent_hex,
              icon_name = EXCLUDED.icon_name,
              disclaimer = EXCLUDED.disclaimer,
              sort_order = EXCLUDED.sort_order,
              is_published = TRUE,
              updated_by = EXCLUDED.updated_by,
              updated_at = NOW()`
          : "NOTHING"
      }
      `,
      [
        d.id,
        d.code,
        d.name,
        d.tagline,
        d.description,
        JSON.stringify(d.classifications),
        JSON.stringify(d.highlights),
        d.accentHex,
        d.iconName,
        d.disclaimer ?? null,
        i + 1,
        actorEmail,
      ]
    );
  }

  for (let i = 0; i < COMPANY_CONFIG.projects.items.length; i++) {
    const p = COMPANY_CONFIG.projects.items[i];
    await pool.query(
      `
      INSERT INTO innovation_projects (
        id, title, subtitle, status, division, summary, objectives,
        timeline_label, sort_order, is_published, updated_by, updated_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,TRUE,$10,NOW())
      ON CONFLICT (id) DO ${
        overwrite
          ? `UPDATE SET
              title = EXCLUDED.title,
              subtitle = EXCLUDED.subtitle,
              status = EXCLUDED.status,
              division = EXCLUDED.division,
              summary = EXCLUDED.summary,
              objectives = EXCLUDED.objectives,
              timeline_label = EXCLUDED.timeline_label,
              sort_order = EXCLUDED.sort_order,
              is_published = TRUE,
              updated_by = EXCLUDED.updated_by,
              updated_at = NOW()`
          : "NOTHING"
      }
      `,
      [
        p.id,
        p.title,
        p.subtitle,
        p.status,
        p.division,
        p.summary,
        JSON.stringify(p.objectives),
        p.timelineLabel,
        i + 1,
        actorEmail,
      ]
    );
  }
}

function mapDivisionRow(row: Record<string, unknown>): ManagedDivision {
  return {
    id: String(row.id),
    code: String(row.code),
    name: String(row.name),
    tagline: String(row.tagline),
    description: String(row.description),
    classifications: Array.isArray(row.classifications)
      ? (row.classifications as DivisionClassification[])
      : [],
    highlights: Array.isArray(row.highlights)
      ? (row.highlights as string[])
      : [],
    accentHex: String(row.accent_hex || "#397BFF"),
    iconName: (row.icon_name as BusinessDivision["iconName"]) || "Cpu",
    disclaimer: row.disclaimer ? String(row.disclaimer) : undefined,
    sortOrder: Number(row.sort_order ?? 0),
    isPublished: Boolean(row.is_published),
    updatedBy: row.updated_by ? String(row.updated_by) : null,
    updatedAt: row.updated_at ? new Date(String(row.updated_at)).toISOString() : null,
  };
}

function mapProjectRow(row: Record<string, unknown>): ManagedProject {
  return {
    id: String(row.id),
    title: String(row.title),
    subtitle: String(row.subtitle),
    status: (row.status as ProjectStatus) || "Concept",
    division: String(row.division),
    summary: String(row.summary),
    objectives: Array.isArray(row.objectives)
      ? (row.objectives as string[])
      : [],
    timelineLabel: String(row.timeline_label),
    sortOrder: Number(row.sort_order ?? 0),
    isPublished: Boolean(row.is_published),
    updatedBy: row.updated_by ? String(row.updated_by) : null,
    updatedAt: row.updated_at ? new Date(String(row.updated_at)).toISOString() : null,
  };
}

export function getDefaultCards(): CardsPayload {
  return {
    divisions: COMPANY_CONFIG.divisions.map((d, idx) => ({
      ...d,
      sortOrder: idx + 1,
      isPublished: true,
    })),
    projects: COMPANY_CONFIG.projects.items.map((p, idx) => ({
      ...p,
      sortOrder: idx + 1,
      isPublished: true,
    })),
    dbConfigured: false,
    source: "defaults",
  };
}

/**
 * Returns published cards for the public website.
 * When PostgreSQL/Supabase is connected, only admin-published rows from the DB are displayed.
 */
export async function getPublicCards(): Promise<CardsPayload> {
  if (!isDatabaseConfigured()) {
    return getDefaultCards();
  }

  try {
    const pool = getPool();
    await ensureSchema(pool);

    const [divRes, projRes] = await Promise.all([
      pool.query(
        `SELECT * FROM ecosystem_divisions WHERE is_published = TRUE ORDER BY sort_order ASC, id ASC`
      ),
      pool.query(
        `SELECT * FROM innovation_projects WHERE is_published = TRUE ORDER BY sort_order ASC, id ASC`
      ),
    ]);

    return {
      divisions: divRes.rows.map(mapDivisionRow),
      projects: projRes.rows.map(mapProjectRow),
      dbConfigured: true,
      source: "database",
    };
  } catch (err) {
    console.error("Failed to fetch public cards from PostgreSQL:", err);
    return {
      ...getDefaultCards(),
      dbConfigured: true,
    };
  }
}

export async function getAdminCards(): Promise<CardsPayload> {
  if (!isDatabaseConfigured()) {
    return getDefaultCards();
  }

  const pool = getPool();
  await ensureSchema(pool);

  const [divRes, projRes] = await Promise.all([
    pool.query(
      `SELECT * FROM ecosystem_divisions ORDER BY sort_order ASC, id ASC`
    ),
    pool.query(
      `SELECT * FROM innovation_projects ORDER BY sort_order ASC, id ASC`
    ),
  ]);

  return {
    divisions: divRes.rows.map(mapDivisionRow),
    projects: projRes.rows.map(mapProjectRow),
    dbConfigured: true,
    source: "database",
  };
}

export async function resetCardsToDefaults(actorEmail: string): Promise<void> {
  const pool = getPool();
  await ensureSchema(pool);
  await seedDefaultsInternal(pool, actorEmail, true);
}

export async function upsertDivision(
  input: ManagedDivision,
  actorEmail: string
): Promise<ManagedDivision> {
  const pool = getPool();
  await ensureSchema(pool);

  const res = await pool.query(
    `
    INSERT INTO ecosystem_divisions (
      id, code, name, tagline, description, classifications, highlights,
      accent_hex, icon_name, disclaimer, sort_order, is_published, updated_by, updated_at
    )
    VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10,$11,$12,$13,NOW())
    ON CONFLICT (id) DO UPDATE SET
      code = EXCLUDED.code,
      name = EXCLUDED.name,
      tagline = EXCLUDED.tagline,
      description = EXCLUDED.description,
      classifications = EXCLUDED.classifications,
      highlights = EXCLUDED.highlights,
      accent_hex = EXCLUDED.accent_hex,
      icon_name = EXCLUDED.icon_name,
      disclaimer = EXCLUDED.disclaimer,
      sort_order = EXCLUDED.sort_order,
      is_published = EXCLUDED.is_published,
      updated_by = EXCLUDED.updated_by,
      updated_at = NOW()
    RETURNING *
    `,
    [
      input.id,
      input.code,
      input.name,
      input.tagline,
      input.description,
      JSON.stringify(input.classifications),
      JSON.stringify(input.highlights),
      input.accentHex,
      input.iconName,
      input.disclaimer ?? null,
      input.sortOrder,
      input.isPublished,
      actorEmail,
    ]
  );

  return mapDivisionRow(res.rows[0]);
}

export async function deleteDivision(id: string): Promise<boolean> {
  const pool = getPool();
  await ensureSchema(pool);
  const res = await pool.query(
    `DELETE FROM ecosystem_divisions WHERE id = $1`,
    [id]
  );
  return (res.rowCount ?? 0) > 0;
}

export async function upsertProject(
  input: ManagedProject,
  actorEmail: string
): Promise<ManagedProject> {
  const pool = getPool();
  await ensureSchema(pool);

  const res = await pool.query(
    `
    INSERT INTO innovation_projects (
      id, title, subtitle, status, division, summary, objectives,
      timeline_label, sort_order, is_published, updated_by, updated_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,NOW())
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      subtitle = EXCLUDED.subtitle,
      status = EXCLUDED.status,
      division = EXCLUDED.division,
      summary = EXCLUDED.summary,
      objectives = EXCLUDED.objectives,
      timeline_label = EXCLUDED.timeline_label,
      sort_order = EXCLUDED.sort_order,
      is_published = EXCLUDED.is_published,
      updated_by = EXCLUDED.updated_by,
      updated_at = NOW()
    RETURNING *
    `,
    [
      input.id,
      input.title,
      input.subtitle,
      input.status,
      input.division,
      input.summary,
      JSON.stringify(input.objectives),
      input.timelineLabel,
      input.sortOrder,
      input.isPublished,
      actorEmail,
    ]
  );

  return mapProjectRow(res.rows[0]);
}

export async function deleteProject(id: string): Promise<boolean> {
  const pool = getPool();
  await ensureSchema(pool);
  const res = await pool.query(
    `DELETE FROM innovation_projects WHERE id = $1`,
    [id]
  );
  return (res.rowCount ?? 0) > 0;
}
