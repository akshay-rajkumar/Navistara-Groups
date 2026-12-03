import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import {
  COMPANY_CONFIG,
  type BusinessDivision,
  type CompanyRole,
  type DivisionClassification,
  type InnovationProject,
  type ProjectStatus,
  type RoleCategory,
} from "@/config/company";

import {
  getNeonDirectDatabaseUrl,
  getNeonPostgresEnv,
} from "@/lib/neon";

export interface ManagedDivision extends BusinessDivision {
  sortOrder: number;
  isPublished: boolean;
  updatedBy?: string | null;
  updatedAt?: string | null;
  txid?: string;
}

export interface ManagedProject extends InnovationProject {
  sortOrder: number;
  isPublished: boolean;
  updatedBy?: string | null;
  updatedAt?: string | null;
  txid?: string;
}

export interface ManagedRole extends CompanyRole {
  sortOrder: number;
  isPublished: boolean;
  updatedBy?: string | null;
  updatedAt?: string | null;
  txid?: string;
}

export type InquiryStatus = "unread" | "read" | "replied";
export type InquiryEmailStatus = "pending" | "sent" | "failed" | "not_configured";

export interface ContactInquiry {
  id: string;
  fullName: string;
  senderEmail: string;
  phone: string;
  companyName: string;
  division: string;
  message: string;
  recipientEmail: string;
  emailStatus: InquiryEmailStatus;
  emailError: string | null;
  status: InquiryStatus;
  createdAt: string;
}

export interface CardsPayload {
  divisions: ManagedDivision[];
  projects: ManagedProject[];
  roles: ManagedRole[];
  dbConfigured: boolean;
  source: "database" | "local" | "defaults";
}

interface LocalStoreData {
  divisions: ManagedDivision[];
  projects: ManagedProject[];
  roles: ManagedRole[];
  inquiries?: ContactInquiry[];
}

const LOCAL_STORE_PATH = path.join(process.cwd(), ".data", "cms-store.json");
const SCHEMA_VERSION = 2;

declare global {
  // eslint-disable-next-line no-var
  var __navistaraPgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __navistaraSchemaVersion: number | undefined;
  // eslint-disable-next-line no-var
  var __navistaraDbCooldownUntil: number | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getDatabaseName(): string {
  const { postgres } = getNeonPostgresEnv();
  try {
    const parsed = new URL(postgres.databaseUrl);
    return parsed.pathname.replace(/^\//, "") || "neondb";
  } catch {
    return "neondb";
  }
}

function createPgPool(rawConnectionString: string, max = 5): Pool {
  const isLocalhost =
    rawConnectionString.includes("localhost") ||
    rawConnectionString.includes("127.0.0.1");
  const connectionString = isLocalhost
    ? rawConnectionString
    : rawConnectionString.replace("sslmode=require", "sslmode=verify-full");

  const pool = new Pool({
    connectionString,
    max,
    connectionTimeoutMillis: 4000,
    ssl: isLocalhost ? false : undefined,
  });

  // Prevent idle Neon scale-to-zero disconnects from crashing the Node process
  pool.on("error", (err) => {
    console.warn("[neon-postgres] Idle pool client error:", err.message);
  });

  return pool;
}

function getPool(): Pool {
  const { postgres } = getNeonPostgresEnv();

  if (!globalThis.__navistaraPgPool) {
    globalThis.__navistaraPgPool = createPgPool(postgres.databaseUrl, 5);
  }

  return globalThis.__navistaraPgPool;
}

export async function ensureDatabaseReady(): Promise<void> {
  if (!isDatabaseConfigured()) return;
  const pool = getPool();
  await ensureSchema(pool);
}

function readLocalStore(): LocalStoreData {
  const defaults = getDefaultCards();
  try {
    if (!fs.existsSync(LOCAL_STORE_PATH)) {
      return {
        divisions: defaults.divisions,
        projects: defaults.projects,
        roles: defaults.roles,
      };
    }
    const raw = fs.readFileSync(LOCAL_STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
    return {
      divisions: Array.isArray(parsed.divisions)
        ? parsed.divisions
        : defaults.divisions,
      projects: Array.isArray(parsed.projects)
        ? parsed.projects
        : defaults.projects,
      roles: Array.isArray(parsed.roles) ? parsed.roles : defaults.roles,
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
    };
  } catch {
    return {
      divisions: defaults.divisions,
      projects: defaults.projects,
      roles: defaults.roles,
      inquiries: [],
    };
  }
}

function writeLocalStore(data: LocalStoreData): void {
  fs.mkdirSync(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(data, null, 2), "utf8");
}

function sortRecords<T extends { sortOrder: number; id: string }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id)
  );
}

async function ensureSchema(pool: Pool): Promise<void> {
  if (globalThis.__navistaraSchemaVersion === SCHEMA_VERSION) return;

  // Prefer unpooled direct connection for DDL & initial seed per Neon best practices
  const directUrl = getNeonDirectDatabaseUrl();
  const useSeparateDirect =
    Boolean(directUrl) && directUrl !== process.env.DATABASE_URL?.trim();
  const migrationPool = useSeparateDirect
    ? createPgPool(directUrl!, 1)
    : pool;

  try {
    await migrationPool.query(`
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

    CREATE TABLE IF NOT EXISTS company_roles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role_title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'employee',
      department TEXT NOT NULL DEFAULT '',
      responsibilities TEXT NOT NULL,
      photo_url TEXT,
      accent_hex TEXT NOT NULL DEFAULT '#D4AF37',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_published BOOLEAN NOT NULL DEFAULT TRUE,
      updated_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS contact_inquiries (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      sender_email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      company_name TEXT NOT NULL DEFAULT '',
      division TEXT NOT NULL,
      message TEXT NOT NULL,
      recipient_email TEXT NOT NULL,
      email_status TEXT NOT NULL DEFAULT 'pending',
      email_error TEXT,
      status TEXT NOT NULL DEFAULT 'unread',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

    // Seed initial divisions & projects strictly once on a brand-new database
    const seedFlag = await migrationPool.query(
      `SELECT value FROM cms_meta WHERE key = 'seeded_v1'`
    );
    if (seedFlag.rowCount === 0) {
      await seedDefaultsInternal(migrationPool, "system-initial-seed", false);
      await migrationPool.query(
        `INSERT INTO cms_meta (key, value) VALUES ('seeded_v1', 'true') ON CONFLICT (key) DO NOTHING`
      );
    }

    // Seed initial company roles once if this DB predates company_roles
    const rolesSeedFlag = await migrationPool.query(
      `SELECT value FROM cms_meta WHERE key = 'roles_seeded_v1'`
    );
    if (rolesSeedFlag.rowCount === 0) {
      await seedRolesInternal(migrationPool, "system-initial-seed", false);
      await migrationPool.query(
        `INSERT INTO cms_meta (key, value) VALUES ('roles_seeded_v1', 'true') ON CONFLICT (key) DO NOTHING`
      );
    }

    globalThis.__navistaraSchemaVersion = SCHEMA_VERSION;
  } finally {
    if (useSeparateDirect) {
      await migrationPool.end().catch(() => {});
    }
  }
}

async function seedRolesInternal(
  pool: Pool,
  actorEmail: string,
  overwrite: boolean
): Promise<void> {
  for (let i = 0; i < COMPANY_CONFIG.roles.length; i++) {
    const r = COMPANY_CONFIG.roles[i];
    await pool.query(
      `
      INSERT INTO company_roles (
        id, name, role_title, category, department, responsibilities, photo_url,
        accent_hex, sort_order, is_published, updated_by, updated_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE,$10,NOW())
      ON CONFLICT (id) DO ${
        overwrite
          ? `UPDATE SET
              name = EXCLUDED.name,
              role_title = EXCLUDED.role_title,
              category = EXCLUDED.category,
              department = EXCLUDED.department,
              responsibilities = EXCLUDED.responsibilities,
              photo_url = EXCLUDED.photo_url,
              accent_hex = EXCLUDED.accent_hex,
              sort_order = EXCLUDED.sort_order,
              is_published = TRUE,
              updated_by = EXCLUDED.updated_by,
              updated_at = NOW()`
          : "NOTHING"
      }
      `,
      [
        r.id,
        r.name,
        r.roleTitle,
        r.category,
        r.department,
        r.responsibilities,
        r.photoUrl,
        r.accentHex,
        i + 1,
        actorEmail,
      ]
    );
  }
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

  await seedRolesInternal(pool, actorEmail, overwrite);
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
    ...(row.txid ? { txid: String(row.txid) } : {}),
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
    ...(row.txid ? { txid: String(row.txid) } : {}),
  };
}

function mapRoleRow(row: Record<string, unknown>): ManagedRole {
  return {
    id: String(row.id),
    name: String(row.name),
    roleTitle: String(row.role_title),
    category:
      row.category === "founder_ceo" ? "founder_ceo" : ("employee" as RoleCategory),
    department: String(row.department || ""),
    responsibilities: String(row.responsibilities || ""),
    photoUrl: row.photo_url ? String(row.photo_url) : null,
    accentHex: String(row.accent_hex || "#D4AF37"),
    sortOrder: Number(row.sort_order ?? 0),
    isPublished: Boolean(row.is_published),
    updatedBy: row.updated_by ? String(row.updated_by) : null,
    updatedAt: row.updated_at ? new Date(String(row.updated_at)).toISOString() : null,
    ...(row.txid ? { txid: String(row.txid) } : {}),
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
    roles: COMPANY_CONFIG.roles.map((r, idx) => ({
      ...r,
      sortOrder: idx + 1,
      isPublished: true,
    })),
    dbConfigured: false,
    source: "defaults",
  };
}

/**
 * Returns published cards and company roles for the public website.
 * Uses PostgreSQL when DATABASE_URL is configured; otherwise reads the local CMS store.
 */
export async function getPublicCards(): Promise<CardsPayload> {
  if (!isDatabaseConfigured()) {
    const local = readLocalStore();
    return {
      divisions: sortRecords(local.divisions).filter((d) => d.isPublished),
      projects: sortRecords(local.projects).filter((p) => p.isPublished),
      roles: sortRecords(local.roles).filter((r) => r.isPublished),
      dbConfigured: false,
      source: fs.existsSync(LOCAL_STORE_PATH) ? "local" : "defaults",
    };
  }

  if (
    globalThis.__navistaraDbCooldownUntil &&
    Date.now() < globalThis.__navistaraDbCooldownUntil
  ) {
    return {
      ...getDefaultCards(),
      dbConfigured: true,
    };
  }

  try {
    const pool = getPool();
    await ensureSchema(pool);

    const [divRes, projRes, roleRes] = await Promise.all([
      pool.query(
        `SELECT * FROM ecosystem_divisions WHERE is_published = TRUE ORDER BY sort_order ASC, id ASC`
      ),
      pool.query(
        `SELECT * FROM innovation_projects WHERE is_published = TRUE ORDER BY sort_order ASC, id ASC`
      ),
      pool.query(
        `SELECT * FROM company_roles WHERE is_published = TRUE ORDER BY sort_order ASC, id ASC`
      ),
    ]);

    globalThis.__navistaraDbCooldownUntil = undefined;
    return {
      divisions: divRes.rows.map(mapDivisionRow),
      projects: projRes.rows.map(mapProjectRow),
      roles: roleRes.rows.map(mapRoleRow),
      dbConfigured: true,
      source: "database",
    };
  } catch (err) {
    globalThis.__navistaraDbCooldownUntil = Date.now() + 20_000;
    const message = err instanceof Error ? err.message : String(err);
    console.warn(
      `[neon-postgres] Falling back to default cards (${message}).`
    );
    return {
      ...getDefaultCards(),
      dbConfigured: true,
    };
  }
}

export async function getAdminCards(): Promise<CardsPayload> {
  if (!isDatabaseConfigured()) {
    const local = readLocalStore();
    return {
      divisions: sortRecords(local.divisions),
      projects: sortRecords(local.projects),
      roles: sortRecords(local.roles),
      dbConfigured: false,
      source: fs.existsSync(LOCAL_STORE_PATH) ? "local" : "defaults",
    };
  }

  const pool = getPool();
  await ensureSchema(pool);

  const [divRes, projRes, roleRes] = await Promise.all([
    pool.query(
      `SELECT * FROM ecosystem_divisions ORDER BY sort_order ASC, id ASC`
    ),
    pool.query(
      `SELECT * FROM innovation_projects ORDER BY sort_order ASC, id ASC`
    ),
    pool.query(
      `SELECT * FROM company_roles ORDER BY sort_order ASC, id ASC`
    ),
  ]);

  return {
    divisions: divRes.rows.map(mapDivisionRow),
    projects: projRes.rows.map(mapProjectRow),
    roles: roleRes.rows.map(mapRoleRow),
    dbConfigured: true,
    source: "database",
  };
}

export async function resetCardsToDefaults(actorEmail: string): Promise<void> {
  if (!isDatabaseConfigured()) {
    const defaults = getDefaultCards();
    writeLocalStore({
      divisions: defaults.divisions,
      projects: defaults.projects,
      roles: defaults.roles,
    });
    return;
  }

  const pool = getPool();
  await ensureSchema(pool);
  await seedDefaultsInternal(pool, actorEmail, true);
}

export async function upsertDivision(
  input: ManagedDivision,
  actorEmail: string
): Promise<ManagedDivision> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const saved: ManagedDivision = {
      ...input,
      updatedBy: actorEmail,
      updatedAt: new Date().toISOString(),
    };
    const idx = store.divisions.findIndex((d) => d.id === saved.id);
    if (idx >= 0) {
      store.divisions[idx] = saved;
    } else {
      store.divisions.push(saved);
    }
    writeLocalStore(store);
    return saved;
  }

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
    RETURNING *, pg_current_xact_id()::text AS txid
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
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const prevLen = store.divisions.length;
    store.divisions = store.divisions.filter((d) => d.id !== id);
    if (store.divisions.length === prevLen) return false;
    writeLocalStore(store);
    return true;
  }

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
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const saved: ManagedProject = {
      ...input,
      updatedBy: actorEmail,
      updatedAt: new Date().toISOString(),
    };
    const idx = store.projects.findIndex((p) => p.id === saved.id);
    if (idx >= 0) {
      store.projects[idx] = saved;
    } else {
      store.projects.push(saved);
    }
    writeLocalStore(store);
    return saved;
  }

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
    RETURNING *, pg_current_xact_id()::text AS txid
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
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const prevLen = store.projects.length;
    store.projects = store.projects.filter((p) => p.id !== id);
    if (store.projects.length === prevLen) return false;
    writeLocalStore(store);
    return true;
  }

  const pool = getPool();
  await ensureSchema(pool);
  const res = await pool.query(
    `DELETE FROM innovation_projects WHERE id = $1`,
    [id]
  );
  return (res.rowCount ?? 0) > 0;
}

export async function upsertRole(
  input: ManagedRole,
  actorEmail: string
): Promise<ManagedRole> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const saved: ManagedRole = {
      ...input,
      updatedBy: actorEmail,
      updatedAt: new Date().toISOString(),
    };
    const idx = store.roles.findIndex((r) => r.id === saved.id);
    if (idx >= 0) {
      store.roles[idx] = saved;
    } else {
      store.roles.push(saved);
    }
    writeLocalStore(store);
    return saved;
  }

  const pool = getPool();
  await ensureSchema(pool);

  const res = await pool.query(
    `
    INSERT INTO company_roles (
      id, name, role_title, category, department, responsibilities, photo_url,
      accent_hex, sort_order, is_published, updated_by, updated_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW())
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name,
      role_title = EXCLUDED.role_title,
      category = EXCLUDED.category,
      department = EXCLUDED.department,
      responsibilities = EXCLUDED.responsibilities,
      photo_url = EXCLUDED.photo_url,
      accent_hex = EXCLUDED.accent_hex,
      sort_order = EXCLUDED.sort_order,
      is_published = EXCLUDED.is_published,
      updated_by = EXCLUDED.updated_by,
      updated_at = NOW()
    RETURNING *, pg_current_xact_id()::text AS txid
    `,
    [
      input.id,
      input.name,
      input.roleTitle,
      input.category,
      input.department,
      input.responsibilities,
      input.photoUrl,
      input.accentHex,
      input.sortOrder,
      input.isPublished,
      actorEmail,
    ]
  );

  return mapRoleRow(res.rows[0]);
}

export async function deleteRole(id: string): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const prevLen = store.roles.length;
    store.roles = store.roles.filter((r) => r.id !== id);
    if (store.roles.length === prevLen) return false;
    writeLocalStore(store);
    return true;
  }

  const pool = getPool();
  await ensureSchema(pool);
  const res = await pool.query(`DELETE FROM company_roles WHERE id = $1`, [
    id,
  ]);
  return (res.rowCount ?? 0) > 0;
}

function mapInquiryRow(row: Record<string, unknown>): ContactInquiry {
  const emailStatus = row.email_status;
  const status = row.status;
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    senderEmail: String(row.sender_email),
    phone: String(row.phone || ""),
    companyName: String(row.company_name || ""),
    division: String(row.division),
    message: String(row.message),
    recipientEmail: String(row.recipient_email),
    emailStatus:
      emailStatus === "sent" ||
      emailStatus === "failed" ||
      emailStatus === "not_configured"
        ? emailStatus
        : "pending",
    emailError: row.email_error ? String(row.email_error) : null,
    status:
      status === "read" || status === "replied" ? status : "unread",
    createdAt: row.created_at
      ? new Date(String(row.created_at)).toISOString()
      : new Date().toISOString(),
  };
}

export async function createInquiry(input: {
  id: string;
  fullName: string;
  senderEmail: string;
  phone: string;
  companyName: string;
  division: string;
  message: string;
  recipientEmail: string;
}): Promise<ContactInquiry> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const record: ContactInquiry = {
      ...input,
      emailStatus: "pending",
      emailError: null,
      status: "unread",
      createdAt: new Date().toISOString(),
    };
    store.inquiries = [record, ...(store.inquiries ?? [])];
    writeLocalStore(store);
    return record;
  }

  const pool = getPool();
  await ensureSchema(pool);
  const res = await pool.query(
    `
    INSERT INTO contact_inquiries (
      id, full_name, sender_email, phone, company_name, division,
      message, recipient_email, email_status, status, created_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending','unread',NOW())
    RETURNING *
    `,
    [
      input.id,
      input.fullName,
      input.senderEmail,
      input.phone,
      input.companyName,
      input.division,
      input.message,
      input.recipientEmail,
    ]
  );
  return mapInquiryRow(res.rows[0]);
}

export async function updateInquiryDelivery(
  id: string,
  emailStatus: InquiryEmailStatus,
  emailError: string | null = null
): Promise<void> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const list = store.inquiries ?? [];
    const idx = list.findIndex((item) => item.id === id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], emailStatus, emailError };
      store.inquiries = list;
      writeLocalStore(store);
    }
    return;
  }

  const pool = getPool();
  await ensureSchema(pool);
  await pool.query(
    `UPDATE contact_inquiries SET email_status = $2, email_error = $3 WHERE id = $1`,
    [id, emailStatus, emailError]
  );
}

export async function listInquiries(): Promise<ContactInquiry[]> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    return [...(store.inquiries ?? [])].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  const pool = getPool();
  await ensureSchema(pool);
  const res = await pool.query(
    `SELECT * FROM contact_inquiries ORDER BY created_at DESC LIMIT 200`
  );
  return res.rows.map(mapInquiryRow);
}

export async function updateInquiryStatus(
  id: string,
  status: InquiryStatus
): Promise<ContactInquiry | null> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const list = store.inquiries ?? [];
    const idx = list.findIndex((item) => item.id === id);
    if (idx < 0) return null;
    list[idx] = { ...list[idx], status };
    store.inquiries = list;
    writeLocalStore(store);
    return list[idx];
  }

  const pool = getPool();
  await ensureSchema(pool);
  const res = await pool.query(
    `UPDATE contact_inquiries SET status = $2 WHERE id = $1 RETURNING *`,
    [id, status]
  );
  if ((res.rowCount ?? 0) === 0) return null;
  return mapInquiryRow(res.rows[0]);
}

export async function deleteInquiry(id: string): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const prevLen = (store.inquiries ?? []).length;
    store.inquiries = (store.inquiries ?? []).filter((item) => item.id !== id);
    if (store.inquiries.length === prevLen) return false;
    writeLocalStore(store);
    return true;
  }

  const pool = getPool();
  await ensureSchema(pool);
  const res = await pool.query(
    `DELETE FROM contact_inquiries WHERE id = $1`,
    [id]
  );
  return (res.rowCount ?? 0) > 0;
}
