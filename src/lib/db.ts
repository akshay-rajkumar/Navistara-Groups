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
import {
  getDefaultMediaAssets,
  getDefaultPages,
  getDefaultSections,
  getDefaultSiteSettings,
  ROLE_DEFAULT_PERMISSIONS,
  type AdminUser,
  type AuditLogEntry,
  type ContentRevision,
  type MediaAsset,
  type SitePage,
  type SiteSection,
  type SiteSettings,
} from "@/lib/cms-types";
import type {
  StoredAnalyticsEventV2,
  StoredAnalyticsSession,
} from "@/lib/analytics-types";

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

export interface StoredAdminUser extends AdminUser {
  passwordHash: string;
}

export interface StoredAnalyticsEvent {
  id: string;
  path: string;
  referrer: string;
  userAgentType: "desktop" | "mobile" | "tablet";
  sessionHash: string;
  createdAt: string;
}

export interface LocalStoreData {
  divisions: ManagedDivision[];
  projects: ManagedProject[];
  roles: ManagedRole[];
  inquiries?: ContactInquiry[];
  pages?: SitePage[];
  sections?: SiteSection[];
  revisions?: ContentRevision[];
  media?: MediaAsset[];
  users?: StoredAdminUser[];
  settings?: SiteSettings;
  auditLogs?: AuditLogEntry[];
  analyticsEvents?: StoredAnalyticsEvent[];
  analyticsEventsV2?: StoredAnalyticsEventV2[];
  analyticsSessions?: StoredAnalyticsSession[];
}

const LOCAL_STORE_PATH = path.join(process.cwd(), ".data", "cms-store.json");
const SCHEMA_VERSION = 7;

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
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 20000,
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

export async function getDbPool(): Promise<Pool> {
  const pool = getPool();
  await ensureSchema(pool);
  return pool;
}

export async function ensureDatabaseReady(): Promise<void> {
  if (!isDatabaseConfigured()) return;
  const pool = getPool();
  await ensureSchema(pool);
}

export function readLocalStore(): LocalStoreData {
  const defaults = getDefaultCards();
  try {
    if (!fs.existsSync(LOCAL_STORE_PATH)) {
      return {
        divisions: defaults.divisions,
        projects: defaults.projects,
        roles: defaults.roles,
        inquiries: [],
        pages: getDefaultPages(),
        sections: getDefaultSections(),
        revisions: [],
        media: getDefaultMediaAssets(),
        users: [],
        settings: getDefaultSiteSettings(),
        auditLogs: [],
        analyticsEvents: [],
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
      pages: Array.isArray(parsed.pages) ? parsed.pages : getDefaultPages(),
      sections: Array.isArray(parsed.sections)
        ? parsed.sections
        : getDefaultSections(),
      revisions: Array.isArray(parsed.revisions) ? parsed.revisions : [],
      media: Array.isArray(parsed.media)
        ? parsed.media
        : getDefaultMediaAssets(),
      users: Array.isArray(parsed.users) ? parsed.users : [],
      settings: parsed.settings ? parsed.settings : getDefaultSiteSettings(),
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      analyticsEvents: Array.isArray(parsed.analyticsEvents)
        ? parsed.analyticsEvents
        : [],
      analyticsEventsV2: Array.isArray(parsed.analyticsEventsV2)
        ? parsed.analyticsEventsV2
        : [],
      analyticsSessions: Array.isArray(parsed.analyticsSessions)
        ? parsed.analyticsSessions
        : [],
    };
  } catch {
    return {
      divisions: defaults.divisions,
      projects: defaults.projects,
      roles: defaults.roles,
      inquiries: [],
      pages: getDefaultPages(),
      sections: getDefaultSections(),
      revisions: [],
      media: getDefaultMediaAssets(),
      users: [],
      settings: getDefaultSiteSettings(),
      auditLogs: [],
      analyticsEvents: [],
    };
  }
}

export function writeLocalStore(data: LocalStoreData): void {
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
      project_url TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_published BOOLEAN NOT NULL DEFAULT TRUE,
      updated_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE innovation_projects
      ADD COLUMN IF NOT EXISTS project_url TEXT;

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

    CREATE TABLE IF NOT EXISTS site_pages (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      hero_heading TEXT NOT NULL DEFAULT '',
      hero_description TEXT NOT NULL DEFAULT '',
      layout TEXT NOT NULL DEFAULT 'standard',
      status TEXT NOT NULL DEFAULT 'published',
      is_visible BOOLEAN NOT NULL DEFAULT TRUE,
      is_system BOOLEAN NOT NULL DEFAULT FALSE,
      published_at TIMESTAMPTZ,
      scheduled_for TIMESTAMPTZ,
      seo_title TEXT NOT NULL DEFAULT '',
      seo_description TEXT NOT NULL DEFAULT '',
      seo_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
      og_image TEXT,
      canonical_url TEXT,
      blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
      draft_blocks JSONB,
      sort_order INTEGER NOT NULL DEFAULT 0,
      deleted_at TIMESTAMPTZ,
      updated_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS site_sections (
      id TEXT PRIMARY KEY,
      page_slug TEXT NOT NULL DEFAULT '/',
      section_key TEXT NOT NULL,
      section_type TEXT NOT NULL DEFAULT 'builtin',
      title TEXT NOT NULL,
      content JSONB NOT NULL DEFAULT '{}'::jsonb,
      draft_content JSONB,
      status TEXT NOT NULL DEFAULT 'published',
      scheduled_for TIMESTAMPTZ,
      is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      deleted_at TIMESTAMPTZ,
      updated_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (page_slug, section_key)
    );

    CREATE TABLE IF NOT EXISTS content_revisions (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
      note TEXT NOT NULL DEFAULT '',
      created_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS media_assets (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      title TEXT NOT NULL,
      folder TEXT NOT NULL DEFAULT 'images',
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      width INTEGER,
      height INTEGER,
      url TEXT NOT NULL,
      alt_text TEXT NOT NULL DEFAULT '',
      deleted_at TIMESTAMPTZ,
      uploaded_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'editor',
      permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
      status TEXT NOT NULL DEFAULT 'active',
      password_hash TEXT NOT NULL,
      last_login_at TIMESTAMPTZ,
      created_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      id TEXT PRIMARY KEY,
      settings JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL DEFAULT 'admin',
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      summary TEXT NOT NULL,
      details JSONB NOT NULL DEFAULT '{}'::jsonb,
      ip_address TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS analytics_events (
      id TEXT PRIMARY KEY,
      path TEXT NOT NULL,
      referrer TEXT NOT NULL DEFAULT '',
      user_agent_type TEXT NOT NULL DEFAULT 'desktop',
      session_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS event_type TEXT NOT NULL DEFAULT 'page_view';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS visitor_id TEXT NOT NULL DEFAULT '';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS session_id TEXT NOT NULL DEFAULT '';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS page_title TEXT NOT NULL DEFAULT '';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS traffic_channel TEXT NOT NULL DEFAULT 'Direct';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS traffic_source TEXT NOT NULL DEFAULT '(direct)';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS utm_source TEXT NOT NULL DEFAULT '';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS utm_medium TEXT NOT NULL DEFAULT '';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS utm_campaign TEXT NOT NULL DEFAULT '';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS browser TEXT NOT NULL DEFAULT 'Unknown';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS os TEXT NOT NULL DEFAULT 'Unknown';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS screen_resolution TEXT NOT NULL DEFAULT '';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS country_code TEXT NOT NULL DEFAULT '';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS country TEXT NOT NULL DEFAULT 'Unknown';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS region TEXT NOT NULL DEFAULT '';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT '';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS duration_ms INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS element_label TEXT NOT NULL DEFAULT '';
    ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS target_url TEXT NOT NULL DEFAULT '';

    CREATE TABLE IF NOT EXISTS analytics_sessions (
      id TEXT PRIMARY KEY,
      visitor_id TEXT NOT NULL,
      is_returning BOOLEAN NOT NULL DEFAULT FALSE,
      entry_path TEXT NOT NULL DEFAULT '/',
      current_path TEXT NOT NULL DEFAULT '/',
      exit_path TEXT NOT NULL DEFAULT '/',
      page_views INTEGER NOT NULL DEFAULT 1,
      events_count INTEGER NOT NULL DEFAULT 1,
      traffic_channel TEXT NOT NULL DEFAULT 'Direct',
      traffic_source TEXT NOT NULL DEFAULT '(direct)',
      utm_source TEXT NOT NULL DEFAULT '',
      utm_medium TEXT NOT NULL DEFAULT '',
      utm_campaign TEXT NOT NULL DEFAULT '',
      referrer TEXT NOT NULL DEFAULT '',
      device_type TEXT NOT NULL DEFAULT 'desktop',
      browser TEXT NOT NULL DEFAULT 'Unknown',
      os TEXT NOT NULL DEFAULT 'Unknown',
      screen_resolution TEXT NOT NULL DEFAULT '',
      country_code TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT 'Unknown',
      region TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      latitude DOUBLE PRECISION,
      longitude DOUBLE PRECISION,
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      ended_at TIMESTAMPTZ,
      is_active BOOLEAN NOT NULL DEFAULT TRUE
    );

    CREATE INDEX IF NOT EXISTS idx_analytics_events_created ON analytics_events (created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_analytics_events_session ON analytics_events (session_id);
    CREATE INDEX IF NOT EXISTS idx_analytics_events_path ON analytics_events (path);
    CREATE INDEX IF NOT EXISTS idx_analytics_events_type ON analytics_events (event_type);
    CREATE INDEX IF NOT EXISTS idx_analytics_sessions_last_seen ON analytics_sessions (last_seen_at DESC);
    CREATE INDEX IF NOT EXISTS idx_analytics_sessions_started ON analytics_sessions (started_at DESC);
    CREATE INDEX IF NOT EXISTS idx_analytics_sessions_visitor ON analytics_sessions (visitor_id);

    CREATE TABLE IF NOT EXISTS rate_limits (
      bucket_key TEXT PRIMARY KEY,
      count INTEGER NOT NULL DEFAULT 1,
      reset_at TIMESTAMPTZ NOT NULL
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

    // Seed realistic company example roles once without overwriting custom admin edits
    const rolesV2Flag = await migrationPool.query(
      `SELECT value FROM cms_meta WHERE key = 'roles_seeded_v2'`
    );
    if (rolesV2Flag.rowCount === 0) {
      const primaryCeo = COMPANY_CONFIG.roles[0];
      if (primaryCeo) {
        await migrationPool.query(
          `
          UPDATE company_roles
          SET name = $1,
              role_title = $2,
              department = $3,
              responsibilities = $4,
              photo_url = $5,
              accent_hex = $6,
              updated_by = 'system-example-roles-seed',
              updated_at = NOW()
          WHERE id = $7
            AND name = 'Founder & Managing Visionary'
            AND photo_url IS NULL
          `,
          [
            primaryCeo.name,
            primaryCeo.roleTitle,
            primaryCeo.department,
            primaryCeo.responsibilities,
            primaryCeo.photoUrl,
            primaryCeo.accentHex,
            primaryCeo.id,
          ]
        );
      }
      await seedRolesInternal(migrationPool, "system-example-roles-seed", false);
      await migrationPool.query(
        `INSERT INTO cms_meta (key, value) VALUES ('roles_seeded_v2', 'true') ON CONFLICT (key) DO NOTHING`
      );
    }

    // Seed Super Admin CMS tables (pages, sections, media, settings, super admin user) once
    const superCmsFlag = await migrationPool.query(
      `SELECT value FROM cms_meta WHERE key = 'super_cms_seeded_v1'`
    );
    if (superCmsFlag.rowCount === 0) {
      await seedSuperCmsInternal(migrationPool);
      await migrationPool.query(
        `INSERT INTO cms_meta (key, value) VALUES ('super_cms_seeded_v1', 'true') ON CONFLICT (key) DO NOTHING`
      );
    }

    globalThis.__navistaraSchemaVersion = SCHEMA_VERSION;
  } finally {
    if (useSeparateDirect) {
      await migrationPool.end().catch(() => {});
    }
  }
}

async function seedSuperCmsInternal(pool: Pool): Promise<void> {
  const settings = getDefaultSiteSettings();
  await pool.query(
    `
    INSERT INTO site_settings (id, settings, updated_by, updated_at)
    VALUES ('global', $1::jsonb, 'system-seed', NOW())
    ON CONFLICT (id) DO NOTHING
    `,
    [JSON.stringify(settings)]
  );

  for (const page of getDefaultPages()) {
    await pool.query(
      `
      INSERT INTO site_pages (
        id, slug, title, subtitle, hero_heading, hero_description, layout, status,
        is_visible, is_system, published_at, scheduled_for, seo_title, seo_description,
        seo_keywords, og_image, canonical_url, blocks, draft_blocks, sort_order,
        deleted_at, updated_by, updated_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NOW(),NULL,$11,$12,$13::jsonb,$14,$15,$16::jsonb,NULL,$17,NULL,'system-seed',NOW())
      ON CONFLICT (id) DO NOTHING
      `,
      [
        page.id,
        page.slug,
        page.title,
        page.subtitle,
        page.heroHeading,
        page.heroDescription,
        page.layout,
        page.status,
        page.isVisible,
        page.isSystem,
        page.seoTitle,
        page.seoDescription,
        JSON.stringify(page.seoKeywords),
        page.ogImage,
        page.canonicalUrl,
        JSON.stringify(page.blocks),
        page.sortOrder,
      ]
    );
  }

  for (const sec of getDefaultSections()) {
    await pool.query(
      `
      INSERT INTO site_sections (
        id, page_slug, section_key, section_type, title, content, draft_content,
        status, scheduled_for, is_enabled, sort_order, deleted_at, updated_by, updated_at
      )
      VALUES ($1,$2,$3,$4,$5,$6::jsonb,NULL,$7,NULL,$8,$9,NULL,'system-seed',NOW())
      ON CONFLICT (id) DO NOTHING
      `,
      [
        sec.id,
        sec.pageSlug,
        sec.sectionKey,
        sec.sectionType,
        sec.title,
        JSON.stringify(sec.content),
        sec.status,
        sec.isEnabled,
        sec.sortOrder,
      ]
    );
  }

  for (const asset of getDefaultMediaAssets()) {
    await pool.query(
      `
      INSERT INTO media_assets (
        id, filename, title, folder, mime_type, file_size, width, height, url, alt_text, uploaded_by, created_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'system-seed',NOW())
      ON CONFLICT (id) DO NOTHING
      `,
      [
        asset.id,
        asset.filename,
        asset.title,
        asset.folder,
        asset.mimeType,
        asset.fileSize,
        asset.width,
        asset.height,
        asset.url,
        asset.altText,
      ]
    );
  }

  const rootAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (rootAdminEmail) {
    await pool.query(
      `
      INSERT INTO admin_users (
        id, email, full_name, role, permissions, status, password_hash, created_by, created_at, updated_at
      )
      VALUES ($1,$2,$3,'super_admin',$4::jsonb,'active',$5,'system-bootstrap',NOW(),NOW())
      ON CONFLICT (email) DO NOTHING
      `,
      [
        "user-super-admin",
        rootAdminEmail,
        "Super Administrator",
        JSON.stringify(ROLE_DEFAULT_PERMISSIONS.super_admin),
        process.env.ADMIN_PASSWORD_HASH?.trim() || "env-managed",
      ]
    );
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
        timeline_label, project_url, sort_order, is_published, updated_by, updated_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,TRUE,$11,NOW())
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
              project_url = EXCLUDED.project_url,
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
        (p as InnovationProject).projectUrl ?? null,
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
    projectUrl: row.project_url ? String(row.project_url) : null,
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
      projectUrl: (p as InnovationProject).projectUrl ?? null,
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
    const existing = readLocalStore();
    writeLocalStore({
      ...existing,
      divisions: defaults.divisions,
      projects: defaults.projects,
      roles: defaults.roles,
      inquiries: existing.inquiries ?? [],
    });
    return;
  }

  const pool = getPool();
  await ensureSchema(pool);
  await seedDefaultsInternal(pool, actorEmail, true);
  await seedRolesInternal(pool, actorEmail, true);
}

export async function seedExampleRoles(actorEmail: string): Promise<void> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const defaults = getDefaultCards().roles;
    const existingIds = new Set(store.roles.map((r) => r.id));
    const missing = defaults
      .filter((r) => !existingIds.has(r.id))
      .map((r) => ({
        ...r,
        updatedBy: actorEmail,
        updatedAt: new Date().toISOString(),
      }));
    if (missing.length > 0) {
      writeLocalStore({
        ...store,
        roles: [...store.roles, ...missing],
      });
    }
    return;
  }

  const pool = getPool();
  await ensureSchema(pool);
  await seedRolesInternal(pool, actorEmail, false);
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
      timeline_label, project_url, sort_order, is_published, updated_by, updated_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12,NOW())
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      subtitle = EXCLUDED.subtitle,
      status = EXCLUDED.status,
      division = EXCLUDED.division,
      summary = EXCLUDED.summary,
      objectives = EXCLUDED.objectives,
      timeline_label = EXCLUDED.timeline_label,
      project_url = EXCLUDED.project_url,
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
      input.projectUrl ?? null,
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
