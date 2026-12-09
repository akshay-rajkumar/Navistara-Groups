import crypto from "node:crypto";
import {
  getDefaultMediaAssets,
  getDefaultPages,
  getDefaultSections,
  getDefaultSiteSettings,
  ROLE_DEFAULT_PERMISSIONS,
  type AdminPermission,
  type AdminRole,
  type AdminUser,
  type AnalyticsSummary,
  type AuditLogEntry,
  type ContentRevision,
  type ContentStatus,
  type MediaAsset,
  type MediaFolder,
  type PageLayout,
  type SectionContent,
  type SectionType,
  type SitePage,
  type SiteSection,
  type SiteSettings,
} from "@/lib/cms-types";
import {
  getDbPool,
  isDatabaseConfigured,
  readLocalStore,
  writeLocalStore,
  type StoredAdminUser,
  type StoredAnalyticsEvent,
} from "@/lib/db";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, hex] = storedHash.split(":");
  if (!salt || !hex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const stored = Buffer.from(hex, "hex");
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

export function isSafeSvgDataUrl(dataUrl: string): boolean {
  const match = /^data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)$/i.exec(
    dataUrl.trim()
  );
  if (!match) return false;
  try {
    const decoded = Buffer.from(match[1], "base64").toString("utf8");
    // Block active HTML/script constructs inside uploaded SVGs
    if (
      /<script\b|<foreignObject\b|<iframe\b|<object\b|<embed\b|javascript:|vbscript:|\bon[a-z]+\s*=/i.test(
        decoded
      )
    ) {
      return false;
    }
    return /<svg\b/i.test(decoded);
  } catch {
    return false;
  }
}

export function sanitizeSafeUrl(
  raw: string | null | undefined,
  options: { allowDataImage?: boolean; allowHash?: boolean } = {}
): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (options.allowHash && trimmed.startsWith("#")) return trimmed;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (options.allowDataImage) {
    if (
      /^data:image\/(png|jpe?g|webp|avif|gif);base64,[A-Za-z0-9+/=]+$/i.test(
        trimmed
      )
    ) {
      return trimmed;
    }
    if (isSafeSvgDataUrl(trimmed)) {
      return trimmed;
    }
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return trimmed;
    }
  } catch {
    // invalid URL
  }
  return null;
}

export function isContentLive(
  status: ContentStatus,
  scheduledFor: string | null,
  deletedAt: string | null
): boolean {
  if (deletedAt) return false;
  if (status === "published") return true;
  if (status === "scheduled" && scheduledFor) {
    const ts = new Date(scheduledFor).getTime();
    return Number.isFinite(ts) && ts <= Date.now();
  }
  return false;
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
}

// ---------------------------------------------------------------------------
// Audit Logging
// ---------------------------------------------------------------------------

export async function writeAuditLog(input: {
  actorEmail: string;
  actorRole: AdminRole;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}): Promise<void> {
  const entry: AuditLogEntry = {
    id: makeId("audit"),
    actorEmail: input.actorEmail,
    actorRole: input.actorRole,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    summary: input.summary,
    details: input.details ?? {},
    ipAddress: input.ipAddress ?? null,
    createdAt: new Date().toISOString(),
  };

  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    store.auditLogs = [entry, ...(store.auditLogs ?? [])].slice(0, 500);
    writeLocalStore(store);
    return;
  }

  try {
    const pool = await getDbPool();
    await pool.query(
      `
      INSERT INTO audit_logs (
        id, actor_email, actor_role, action, entity_type, entity_id, summary, details, ip_address, created_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,NOW())
      `,
      [
        entry.id,
        entry.actorEmail,
        entry.actorRole,
        entry.action,
        entry.entityType,
        entry.entityId,
        entry.summary,
        JSON.stringify(entry.details),
        entry.ipAddress,
      ]
    );
  } catch (err) {
    console.warn("[audit] Failed to write audit log:", err);
  }
}

export async function listAuditLogs(limit = 200): Promise<AuditLogEntry[]> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    return (store.auditLogs ?? []).slice(0, limit);
  }

  const pool = await getDbPool();
  const res = await pool.query(
    `SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT $1`,
    [Math.min(500, Math.max(1, limit))]
  );
  return res.rows.map((row) => ({
    id: String(row.id),
    actorEmail: String(row.actor_email),
    actorRole: (row.actor_role as AdminRole) || "admin",
    action: String(row.action),
    entityType: String(row.entity_type),
    entityId: row.entity_id ? String(row.entity_id) : null,
    summary: String(row.summary),
    details: (row.details as Record<string, unknown>) || {},
    ipAddress: row.ip_address ? String(row.ip_address) : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
  }));
}

// ---------------------------------------------------------------------------
// Content Revisions (Restore Previously Saved Content)
// ---------------------------------------------------------------------------

export async function createRevision(input: {
  entityType: ContentRevision["entityType"];
  entityId: string;
  snapshot: Record<string, unknown>;
  note: string;
  createdBy: string;
}): Promise<void> {
  const rev: ContentRevision = {
    id: makeId("rev"),
    entityType: input.entityType,
    entityId: input.entityId,
    snapshot: input.snapshot,
    note: input.note,
    createdBy: input.createdBy,
    createdAt: new Date().toISOString(),
  };

  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    store.revisions = [rev, ...(store.revisions ?? [])].slice(0, 300);
    writeLocalStore(store);
    return;
  }

  const pool = await getDbPool();
  await pool.query(
    `
    INSERT INTO content_revisions (id, entity_type, entity_id, snapshot, note, created_by, created_at)
    VALUES ($1,$2,$3,$4::jsonb,$5,$6,NOW())
    `,
    [
      rev.id,
      rev.entityType,
      rev.entityId,
      JSON.stringify(rev.snapshot),
      rev.note,
      rev.createdBy,
    ]
  );
}

export async function listRevisions(
  entityType?: ContentRevision["entityType"],
  entityId?: string
): Promise<ContentRevision[]> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    return (store.revisions ?? []).filter(
      (r) =>
        (!entityType || r.entityType === entityType) &&
        (!entityId || r.entityId === entityId)
    );
  }

  const pool = await getDbPool();
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (entityType) {
    params.push(entityType);
    clauses.push(`entity_type = $${params.length}`);
  }
  if (entityId) {
    params.push(entityId);
    clauses.push(`entity_id = $${params.length}`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const res = await pool.query(
    `SELECT * FROM content_revisions ${where} ORDER BY created_at DESC LIMIT 80`,
    params
  );
  return res.rows.map((row) => ({
    id: String(row.id),
    entityType: row.entity_type as ContentRevision["entityType"],
    entityId: String(row.entity_id),
    snapshot: (row.snapshot as Record<string, unknown>) || {},
    note: String(row.note || ""),
    createdBy: row.created_by ? String(row.created_by) : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
  }));
}

export async function getRevisionById(
  id: string
): Promise<ContentRevision | null> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    return (store.revisions ?? []).find((r) => r.id === id) ?? null;
  }

  const pool = await getDbPool();
  const res = await pool.query(
    `SELECT * FROM content_revisions WHERE id = $1 LIMIT 1`,
    [id]
  );
  if ((res.rowCount ?? 0) === 0) return null;
  const row = res.rows[0];
  return {
    id: String(row.id),
    entityType: row.entity_type as ContentRevision["entityType"],
    entityId: String(row.entity_id),
    snapshot: (row.snapshot as Record<string, unknown>) || {},
    note: String(row.note || ""),
    createdBy: row.created_by ? String(row.created_by) : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Site Settings
// ---------------------------------------------------------------------------

function mergeSiteSettings(partial?: Partial<SiteSettings> | null): SiteSettings {
  const defaults = getDefaultSiteSettings();
  if (!partial) return defaults;
  return {
    ...defaults,
    ...partial,
    socialLinks: Array.isArray(partial.socialLinks)
      ? partial.socialLinks
      : defaults.socialLinks,
    navItems: Array.isArray(partial.navItems)
      ? partial.navItems
      : defaults.navItems,
    footerLinks: Array.isArray(partial.footerLinks)
      ? partial.footerLinks
      : defaults.footerLinks,
    theme: { ...defaults.theme, ...(partial.theme ?? {}) },
    homepage: { ...defaults.homepage, ...(partial.homepage ?? {}) },
    maintenance: { ...defaults.maintenance, ...(partial.maintenance ?? {}) },
    seo: {
      ...defaults.seo,
      ...(partial.seo ?? {}),
      keywords: Array.isArray(partial.seo?.keywords)
        ? partial.seo.keywords
        : defaults.seo.keywords,
      robotsAllowPaths: Array.isArray(partial.seo?.robotsAllowPaths)
        ? partial.seo.robotsAllowPaths
        : defaults.seo.robotsAllowPaths,
      robotsDisallowPaths: Array.isArray(partial.seo?.robotsDisallowPaths)
        ? partial.seo.robotsDisallowPaths
        : defaults.seo.robotsDisallowPaths,
      sitemapExtraPaths: Array.isArray(partial.seo?.sitemapExtraPaths)
        ? partial.seo.sitemapExtraPaths
        : defaults.seo.sitemapExtraPaths,
    },
    integrations: { ...defaults.integrations, ...(partial.integrations ?? {}) },
  };
}

export async function getSiteSettings(): Promise<SiteSettings> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    return mergeSiteSettings(store.settings);
  }

  try {
    const pool = await getDbPool();
    const res = await pool.query(
      `SELECT settings, updated_by, updated_at FROM site_settings WHERE id = 'global' LIMIT 1`
    );
    if ((res.rowCount ?? 0) === 0) return getDefaultSiteSettings();
    const row = res.rows[0];
    const merged = mergeSiteSettings(row.settings as Partial<SiteSettings>);
    merged.updatedBy = row.updated_by ? String(row.updated_by) : null;
    merged.updatedAt = row.updated_at
      ? new Date(String(row.updated_at)).toISOString()
      : null;
    return merged;
  } catch {
    return getDefaultSiteSettings();
  }
}

export async function updateSiteSettings(
  next: SiteSettings,
  actorEmail: string
): Promise<SiteSettings> {
  const prev = await getSiteSettings();
  await createRevision({
    entityType: "settings",
    entityId: "global",
    snapshot: prev as unknown as Record<string, unknown>,
    note: "Snapshot before settings update",
    createdBy: actorEmail,
  });

  const merged = mergeSiteSettings({
    ...next,
    updatedBy: actorEmail,
    updatedAt: new Date().toISOString(),
  });

  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    store.settings = merged;
    writeLocalStore(store);
    return merged;
  }

  const pool = await getDbPool();
  await pool.query(
    `
    INSERT INTO site_settings (id, settings, updated_by, updated_at)
    VALUES ('global', $1::jsonb, $2, NOW())
    ON CONFLICT (id) DO UPDATE SET
      settings = EXCLUDED.settings,
      updated_by = EXCLUDED.updated_by,
      updated_at = NOW()
    `,
    [JSON.stringify(merged), actorEmail]
  );
  return merged;
}

// ---------------------------------------------------------------------------
// Site Sections CMS
// ---------------------------------------------------------------------------

function mapSectionRow(row: Record<string, unknown>): SiteSection {
  return {
    id: String(row.id),
    pageSlug: String(row.page_slug || "/"),
    sectionKey: String(row.section_key),
    sectionType: (row.section_type as SectionType) || "builtin",
    title: String(row.title),
    content: (row.content as SectionContent) || {},
    draftContent: (row.draft_content as SectionContent | null) ?? null,
    status: (row.status as ContentStatus) || "published",
    scheduledFor: row.scheduled_for
      ? new Date(String(row.scheduled_for)).toISOString()
      : null,
    isEnabled: Boolean(row.is_enabled),
    sortOrder: Number(row.sort_order ?? 0),
    deletedAt: row.deleted_at
      ? new Date(String(row.deleted_at)).toISOString()
      : null,
    updatedBy: row.updated_by ? String(row.updated_by) : null,
    updatedAt: row.updated_at
      ? new Date(String(row.updated_at)).toISOString()
      : null,
  };
}

export async function listSections(options: {
  pageSlug?: string;
  includeDeleted?: boolean;
  publicOnly?: boolean;
  includeDrafts?: boolean;
} = {}): Promise<SiteSection[]> {
  let all: SiteSection[];

  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    all = [...(store.sections ?? getDefaultSections())];
  } else {
    try {
      const pool = await getDbPool();
      const res = await pool.query(
        `SELECT * FROM site_sections ORDER BY sort_order ASC, id ASC`
      );
      all = res.rows.map(mapSectionRow);
    } catch {
      all = getDefaultSections();
    }
  }

  all.sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));

  return all
    .filter((s) => !options.pageSlug || s.pageSlug === options.pageSlug)
    .filter((s) => options.includeDeleted || !s.deletedAt)
    .filter((s) => {
      if (!options.publicOnly) return true;
      if (!s.isEnabled || s.deletedAt) return false;
      if (options.includeDrafts) return true;
      return isContentLive(s.status, s.scheduledFor, s.deletedAt);
    })
    .map((s) => {
      if (options.includeDrafts && s.draftContent) {
        return { ...s, content: s.draftContent };
      }
      if (options.publicOnly && !options.includeDrafts) {
        return { ...s, draftContent: null, updatedBy: "" };
      }
      return s;
    });
}

export async function upsertSection(
  input: Partial<SiteSection> & {
    sectionKey: string;
    title: string;
    content: SectionContent;
  },
  actorEmail: string,
  mode: "publish" | "draft" | "schedule" = "publish"
): Promise<SiteSection> {
  const existingList = await listSections({ includeDeleted: true });
  const existing = existingList.find(
    (s) =>
      (input.id && s.id === input.id) ||
      (s.pageSlug === (input.pageSlug || "/") &&
        s.sectionKey === input.sectionKey)
  );

  if (existing) {
    await createRevision({
      entityType: "section",
      entityId: existing.id,
      snapshot: existing as unknown as Record<string, unknown>,
      note: `Before ${mode} update`,
      createdBy: actorEmail,
    });
  }

  const now = new Date().toISOString();
  const nextStatus: ContentStatus =
    mode === "draft"
      ? existing?.status === "published"
        ? "published"
        : "draft"
      : mode === "schedule"
      ? "scheduled"
      : "published";

  const saved: SiteSection = {
    id: existing?.id || input.id || makeId("sec"),
    pageSlug: input.pageSlug || existing?.pageSlug || "/",
    sectionKey: input.sectionKey,
    sectionType: input.sectionType || existing?.sectionType || "rich_text",
    title: input.title,
    content:
      mode === "draft"
        ? existing?.content ?? input.content
        : input.content,
    draftContent: mode === "draft" ? input.content : null,
    status: nextStatus,
    scheduledFor:
      mode === "schedule"
        ? input.scheduledFor ?? null
        : mode === "publish"
        ? null
        : existing?.scheduledFor ?? null,
    isEnabled: input.isEnabled ?? existing?.isEnabled ?? true,
    sortOrder: input.sortOrder ?? existing?.sortOrder ?? existingList.length + 1,
    deletedAt: null,
    updatedBy: actorEmail,
    updatedAt: now,
  };

  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const list = [...(store.sections ?? getDefaultSections())];
    const idx = list.findIndex((s) => s.id === saved.id);
    if (idx >= 0) list[idx] = saved;
    else list.push(saved);
    store.sections = list;
    writeLocalStore(store);
    return saved;
  }

  const pool = await getDbPool();
  const res = await pool.query(
    `
    INSERT INTO site_sections (
      id, page_slug, section_key, section_type, title, content, draft_content,
      status, scheduled_for, is_enabled, sort_order, deleted_at, updated_by, updated_at
    )
    VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10,$11,NULL,$12,NOW())
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      section_type = EXCLUDED.section_type,
      content = EXCLUDED.content,
      draft_content = EXCLUDED.draft_content,
      status = EXCLUDED.status,
      scheduled_for = EXCLUDED.scheduled_for,
      is_enabled = EXCLUDED.is_enabled,
      sort_order = EXCLUDED.sort_order,
      deleted_at = NULL,
      updated_by = EXCLUDED.updated_by,
      updated_at = NOW()
    RETURNING *
    `,
    [
      saved.id,
      saved.pageSlug,
      saved.sectionKey,
      saved.sectionType,
      saved.title,
      JSON.stringify(saved.content),
      saved.draftContent ? JSON.stringify(saved.draftContent) : null,
      saved.status,
      saved.scheduledFor,
      saved.isEnabled,
      saved.sortOrder,
      actorEmail,
    ]
  );
  return mapSectionRow(res.rows[0]);
}

export async function reorderSections(
  orderedIds: string[],
  actorEmail: string
): Promise<void> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const list = [...(store.sections ?? getDefaultSections())];
    const rank = new Map(orderedIds.map((id, idx) => [id, idx + 1]));
    store.sections = list.map((s) =>
      rank.has(s.id)
        ? { ...s, sortOrder: rank.get(s.id)!, updatedBy: actorEmail }
        : s
    );
    writeLocalStore(store);
    return;
  }

  const pool = await getDbPool();
  for (let i = 0; i < orderedIds.length; i++) {
    await pool.query(
      `UPDATE site_sections SET sort_order = $2, updated_by = $3, updated_at = NOW() WHERE id = $1`,
      [orderedIds[i], i + 1, actorEmail]
    );
  }
}

export async function setSectionDeletedState(
  id: string,
  deleted: boolean,
  actorEmail: string
): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const list = [...(store.sections ?? getDefaultSections())];
    const idx = list.findIndex((s) => s.id === id);
    if (idx < 0) return false;
    list[idx] = {
      ...list[idx],
      deletedAt: deleted ? new Date().toISOString() : null,
      updatedBy: actorEmail,
    };
    store.sections = list;
    writeLocalStore(store);
    return true;
  }

  const pool = await getDbPool();
  const res = await pool.query(
    `UPDATE site_sections SET deleted_at = $2, updated_by = $3, updated_at = NOW() WHERE id = $1`,
    [id, deleted ? new Date().toISOString() : null, actorEmail]
  );
  return (res.rowCount ?? 0) > 0;
}

export async function permanentDeleteSection(id: string): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const list = [...(store.sections ?? getDefaultSections())];
    const next = list.filter((s) => s.id !== id);
    if (next.length === list.length) return false;
    store.sections = next;
    writeLocalStore(store);
    return true;
  }

  const pool = await getDbPool();
  const res = await pool.query(`DELETE FROM site_sections WHERE id = $1`, [id]);
  return (res.rowCount ?? 0) > 0;
}

// ---------------------------------------------------------------------------
// Site Pages CMS
// ---------------------------------------------------------------------------

function mapPageRow(row: Record<string, unknown>): SitePage {
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    subtitle: String(row.subtitle || ""),
    heroHeading: String(row.hero_heading || ""),
    heroDescription: String(row.hero_description || ""),
    layout: (row.layout as PageLayout) || "standard",
    status: (row.status as ContentStatus) || "published",
    isVisible: Boolean(row.is_visible),
    isSystem: Boolean(row.is_system),
    publishedAt: row.published_at
      ? new Date(String(row.published_at)).toISOString()
      : null,
    scheduledFor: row.scheduled_for
      ? new Date(String(row.scheduled_for)).toISOString()
      : null,
    seoTitle: String(row.seo_title || ""),
    seoDescription: String(row.seo_description || ""),
    seoKeywords: Array.isArray(row.seo_keywords)
      ? (row.seo_keywords as string[])
      : [],
    ogImage: row.og_image ? String(row.og_image) : null,
    canonicalUrl: row.canonical_url ? String(row.canonical_url) : null,
    blocks: Array.isArray(row.blocks)
      ? (row.blocks as SitePage["blocks"])
      : [],
    draftBlocks: Array.isArray(row.draft_blocks)
      ? (row.draft_blocks as SitePage["blocks"])
      : null,
    sortOrder: Number(row.sort_order ?? 0),
    deletedAt: row.deleted_at
      ? new Date(String(row.deleted_at)).toISOString()
      : null,
    updatedBy: row.updated_by ? String(row.updated_by) : null,
    updatedAt: row.updated_at
      ? new Date(String(row.updated_at)).toISOString()
      : null,
  };
}

export async function listPages(options: {
  includeDeleted?: boolean;
  publicOnly?: boolean;
  includeDrafts?: boolean;
} = {}): Promise<SitePage[]> {
  let all: SitePage[];
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    all = [...(store.pages ?? getDefaultPages())];
  } else {
    try {
      const pool = await getDbPool();
      const res = await pool.query(
        `SELECT * FROM site_pages ORDER BY sort_order ASC, id ASC`
      );
      all = res.rows.map(mapPageRow);
    } catch {
      all = getDefaultPages();
    }
  }

  all.sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));

  return all
    .filter((p) => options.includeDeleted || !p.deletedAt)
    .filter((p) => {
      if (!options.publicOnly) return true;
      if (!p.isVisible || p.deletedAt) return false;
      if (options.includeDrafts) return true;
      return isContentLive(p.status, p.scheduledFor, p.deletedAt);
    })
    .map((p) => {
      if (options.includeDrafts && p.draftBlocks) {
        return { ...p, blocks: p.draftBlocks };
      }
      if (options.publicOnly && !options.includeDrafts) {
        return { ...p, draftBlocks: null, updatedBy: "" };
      }
      return p;
    });
}

export async function getPageBySlug(
  slug: string,
  options: { publicOnly?: boolean; includeDrafts?: boolean } = {}
): Promise<SitePage | null> {
  const normalized = slug === "/" ? "/" : `/${slug.replace(/^\/+/, "")}`;
  const pages = await listPages({
    includeDeleted: false,
    publicOnly: options.publicOnly,
    includeDrafts: options.includeDrafts,
  });
  return pages.find((p) => p.slug === normalized) ?? null;
}

export async function upsertPage(
  input: Partial<SitePage> & { slug: string; title: string },
  actorEmail: string,
  mode: "publish" | "draft" | "schedule" = "publish"
): Promise<SitePage> {
  const normalizedSlug =
    input.slug === "/"
      ? "/"
      : `/${input.slug
          .trim()
          .toLowerCase()
          .replace(/^\/+/, "")
          .replace(/[^a-z0-9-/]+/g, "-")
          .replace(/^-+|-+$/g, "")}`;

  const existingList = await listPages({ includeDeleted: true });
  const existing = existingList.find(
    (p) => (input.id && p.id === input.id) || p.slug === normalizedSlug
  );

  if (existing) {
    await createRevision({
      entityType: "page",
      entityId: existing.id,
      snapshot: existing as unknown as Record<string, unknown>,
      note: `Before ${mode} update`,
      createdBy: actorEmail,
    });
  }

  const now = new Date().toISOString();
  const nextStatus: ContentStatus =
    mode === "draft"
      ? existing?.status === "published"
        ? "published"
        : "draft"
      : mode === "schedule"
      ? "scheduled"
      : "published";

  const blocksInput = Array.isArray(input.blocks)
    ? input.blocks
    : existing?.blocks ?? [];

  const saved: SitePage = {
    id: existing?.id || input.id || makeId("page"),
    slug: existing?.isSystem ? existing.slug : normalizedSlug,
    title: input.title,
    subtitle: input.subtitle ?? existing?.subtitle ?? "",
    heroHeading: input.heroHeading ?? existing?.heroHeading ?? input.title,
    heroDescription: input.heroDescription ?? existing?.heroDescription ?? "",
    layout: input.layout ?? existing?.layout ?? "standard",
    status: nextStatus,
    isVisible: input.isVisible ?? existing?.isVisible ?? true,
    isSystem: existing?.isSystem ?? false,
    publishedAt:
      mode === "publish" ? now : existing?.publishedAt ?? null,
    scheduledFor:
      mode === "schedule"
        ? input.scheduledFor ?? null
        : mode === "publish"
        ? null
        : existing?.scheduledFor ?? null,
    seoTitle: input.seoTitle ?? existing?.seoTitle ?? input.title,
    seoDescription: input.seoDescription ?? existing?.seoDescription ?? "",
    seoKeywords: Array.isArray(input.seoKeywords)
      ? input.seoKeywords
      : existing?.seoKeywords ?? [],
    ogImage: input.ogImage !== undefined ? input.ogImage : existing?.ogImage ?? null,
    canonicalUrl:
      input.canonicalUrl !== undefined
        ? input.canonicalUrl
        : existing?.canonicalUrl ?? null,
    blocks: mode === "draft" ? existing?.blocks ?? blocksInput : blocksInput,
    draftBlocks: mode === "draft" ? blocksInput : null,
    sortOrder: input.sortOrder ?? existing?.sortOrder ?? existingList.length + 1,
    deletedAt: null,
    updatedBy: actorEmail,
    updatedAt: now,
  };

  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const list = [...(store.pages ?? getDefaultPages())];
    const idx = list.findIndex((p) => p.id === saved.id);
    if (idx >= 0) list[idx] = saved;
    else list.push(saved);
    store.pages = list;
    writeLocalStore(store);
    return saved;
  }

  const pool = await getDbPool();
  const res = await pool.query(
    `
    INSERT INTO site_pages (
      id, slug, title, subtitle, hero_heading, hero_description, layout, status,
      is_visible, is_system, published_at, scheduled_for, seo_title, seo_description,
      seo_keywords, og_image, canonical_url, blocks, draft_blocks, sort_order,
      deleted_at, updated_by, updated_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,$16,$17,$18::jsonb,$19::jsonb,$20,NULL,$21,NOW())
    ON CONFLICT (id) DO UPDATE SET
      slug = EXCLUDED.slug,
      title = EXCLUDED.title,
      subtitle = EXCLUDED.subtitle,
      hero_heading = EXCLUDED.hero_heading,
      hero_description = EXCLUDED.hero_description,
      layout = EXCLUDED.layout,
      status = EXCLUDED.status,
      is_visible = EXCLUDED.is_visible,
      published_at = EXCLUDED.published_at,
      scheduled_for = EXCLUDED.scheduled_for,
      seo_title = EXCLUDED.seo_title,
      seo_description = EXCLUDED.seo_description,
      seo_keywords = EXCLUDED.seo_keywords,
      og_image = EXCLUDED.og_image,
      canonical_url = EXCLUDED.canonical_url,
      blocks = EXCLUDED.blocks,
      draft_blocks = EXCLUDED.draft_blocks,
      sort_order = EXCLUDED.sort_order,
      deleted_at = NULL,
      updated_by = EXCLUDED.updated_by,
      updated_at = NOW()
    RETURNING *
    `,
    [
      saved.id,
      saved.slug,
      saved.title,
      saved.subtitle,
      saved.heroHeading,
      saved.heroDescription,
      saved.layout,
      saved.status,
      saved.isVisible,
      saved.isSystem,
      saved.publishedAt,
      saved.scheduledFor,
      saved.seoTitle,
      saved.seoDescription,
      JSON.stringify(saved.seoKeywords),
      saved.ogImage,
      saved.canonicalUrl,
      JSON.stringify(saved.blocks),
      saved.draftBlocks ? JSON.stringify(saved.draftBlocks) : null,
      saved.sortOrder,
      actorEmail,
    ]
  );
  return mapPageRow(res.rows[0]);
}

export async function setPageDeletedState(
  id: string,
  deleted: boolean,
  actorEmail: string
): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const list = [...(store.pages ?? getDefaultPages())];
    const idx = list.findIndex((p) => p.id === id);
    if (idx < 0) return false;
    if (deleted && list[idx].isSystem) return false;
    list[idx] = {
      ...list[idx],
      deletedAt: deleted ? new Date().toISOString() : null,
      updatedBy: actorEmail,
    };
    store.pages = list;
    writeLocalStore(store);
    return true;
  }

  const pool = await getDbPool();
  const res = deleted
    ? await pool.query(
        `UPDATE site_pages SET deleted_at = NOW(), updated_by = $2, updated_at = NOW() WHERE id = $1 AND is_system = FALSE`,
        [id, actorEmail]
      )
    : await pool.query(
        `UPDATE site_pages SET deleted_at = NULL, updated_by = $2, updated_at = NOW() WHERE id = $1`,
        [id, actorEmail]
      );
  return (res.rowCount ?? 0) > 0;
}

export async function permanentDeletePage(id: string): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const list = [...(store.pages ?? getDefaultPages())];
    const target = list.find((p) => p.id === id);
    if (!target || target.isSystem) return false;
    store.pages = list.filter((p) => p.id !== id);
    writeLocalStore(store);
    return true;
  }

  const pool = await getDbPool();
  const res = await pool.query(
    `DELETE FROM site_pages WHERE id = $1 AND is_system = FALSE`,
    [id]
  );
  return (res.rowCount ?? 0) > 0;
}

// ---------------------------------------------------------------------------
// Media Library
// ---------------------------------------------------------------------------

function mapMediaRow(row: Record<string, unknown>): MediaAsset {
  return {
    id: String(row.id),
    filename: String(row.filename),
    title: String(row.title),
    folder: (row.folder as MediaFolder) || "images",
    mimeType: String(row.mime_type),
    fileSize: Number(row.file_size ?? 0),
    width: row.width !== null && row.width !== undefined ? Number(row.width) : null,
    height: row.height !== null && row.height !== undefined ? Number(row.height) : null,
    url: String(row.url),
    altText: String(row.alt_text || ""),
    deletedAt: row.deleted_at
      ? new Date(String(row.deleted_at)).toISOString()
      : null,
    uploadedBy: row.uploaded_by ? String(row.uploaded_by) : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

export async function listMediaAssets(options: {
  includeDeleted?: boolean;
  folder?: string;
  query?: string;
} = {}): Promise<MediaAsset[]> {
  let all: MediaAsset[];
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    all = [...(store.media ?? getDefaultMediaAssets())];
  } else {
    try {
      const pool = await getDbPool();
      const res = await pool.query(
        `SELECT * FROM media_assets ORDER BY created_at DESC`
      );
      all = res.rows.map(mapMediaRow);
    } catch {
      all = getDefaultMediaAssets();
    }
  }

  const q = options.query?.trim().toLowerCase() || "";
  return all
    .filter((m) => options.includeDeleted || !m.deletedAt)
    .filter((m) => !options.folder || options.folder === "all" || m.folder === options.folder)
    .filter(
      (m) =>
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.filename.toLowerCase().includes(q) ||
        m.altText.toLowerCase().includes(q)
    );
}

export async function getMediaAssetById(id: string): Promise<MediaAsset | null> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    return (store.media ?? getDefaultMediaAssets()).find((m) => m.id === id) ?? null;
  }

  const pool = await getDbPool();
  const res = await pool.query(
    `SELECT * FROM media_assets WHERE id = $1 LIMIT 1`,
    [id]
  );
  if ((res.rowCount ?? 0) === 0) return null;
  return mapMediaRow(res.rows[0]);
}

export async function upsertMediaAsset(
  input: Partial<MediaAsset> & {
    filename: string;
    title: string;
    mimeType: string;
    url: string;
  },
  actorEmail: string
): Promise<MediaAsset> {
  const id = input.id || makeId("media");
  const isDataUrl = input.url.startsWith("data:");
  const publicUrl = isDataUrl ? `/api/media/${id}` : input.url;

  const saved: MediaAsset = {
    id,
    filename: input.filename,
    title: input.title,
    folder: input.folder || "images",
    mimeType: input.mimeType,
    fileSize: input.fileSize ?? 0,
    width: input.width ?? null,
    height: input.height ?? null,
    url: input.url,
    altText: input.altText ?? input.title,
    deletedAt: null,
    uploadedBy: actorEmail,
    createdAt: new Date().toISOString(),
  };

  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const list = [...(store.media ?? getDefaultMediaAssets())];
    const idx = list.findIndex((m) => m.id === saved.id);
    if (idx >= 0) list[idx] = saved;
    else list.unshift(saved);
    store.media = list;
    writeLocalStore(store);
    return { ...saved, url: publicUrl };
  }

  const pool = await getDbPool();
  const res = await pool.query(
    `
    INSERT INTO media_assets (
      id, filename, title, folder, mime_type, file_size, width, height, url, alt_text, deleted_at, uploaded_by, created_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL,$11,NOW())
    ON CONFLICT (id) DO UPDATE SET
      filename = EXCLUDED.filename,
      title = EXCLUDED.title,
      folder = EXCLUDED.folder,
      mime_type = EXCLUDED.mime_type,
      file_size = EXCLUDED.file_size,
      width = EXCLUDED.width,
      height = EXCLUDED.height,
      url = EXCLUDED.url,
      alt_text = EXCLUDED.alt_text,
      deleted_at = NULL,
      uploaded_by = EXCLUDED.uploaded_by
    RETURNING *
    `,
    [
      saved.id,
      saved.filename,
      saved.title,
      saved.folder,
      saved.mimeType,
      saved.fileSize,
      saved.width,
      saved.height,
      saved.url,
      saved.altText,
      actorEmail,
    ]
  );
  const mapped = mapMediaRow(res.rows[0]);
  return { ...mapped, url: publicUrl };
}

export async function setMediaDeletedState(
  id: string,
  deleted: boolean
): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const list = [...(store.media ?? getDefaultMediaAssets())];
    const idx = list.findIndex((m) => m.id === id);
    if (idx < 0) return false;
    list[idx] = {
      ...list[idx],
      deletedAt: deleted ? new Date().toISOString() : null,
    };
    store.media = list;
    writeLocalStore(store);
    return true;
  }

  const pool = await getDbPool();
  const res = await pool.query(
    `UPDATE media_assets SET deleted_at = $2 WHERE id = $1`,
    [id, deleted ? new Date().toISOString() : null]
  );
  return (res.rowCount ?? 0) > 0;
}

export async function permanentDeleteMediaAsset(id: string): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const list = [...(store.media ?? getDefaultMediaAssets())];
    const next = list.filter((m) => m.id !== id);
    if (next.length === list.length) return false;
    store.media = next;
    writeLocalStore(store);
    return true;
  }

  const pool = await getDbPool();
  const res = await pool.query(`DELETE FROM media_assets WHERE id = $1`, [id]);
  return (res.rowCount ?? 0) > 0;
}

// ---------------------------------------------------------------------------
// Admin Users & RBAC
// ---------------------------------------------------------------------------

function mapAdminUserRow(row: Record<string, unknown>): StoredAdminUser {
  const role = (row.role as AdminRole) || "viewer";
  return {
    id: String(row.id),
    email: String(row.email).toLowerCase(),
    fullName: String(row.full_name),
    role,
    permissions: Array.isArray(row.permissions)
      ? (row.permissions as AdminPermission[])
      : ROLE_DEFAULT_PERMISSIONS[role],
    status: row.status === "suspended" ? "suspended" : "active",
    passwordHash: String(row.password_hash || ""),
    lastLoginAt: row.last_login_at
      ? new Date(String(row.last_login_at)).toISOString()
      : null,
    createdBy: row.created_by ? String(row.created_by) : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

export function sanitizePublicUser(user: StoredAdminUser): AdminUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    permissions: user.permissions,
    status: user.status,
    lastLoginAt: user.lastLoginAt,
    createdBy: user.createdBy,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function listAdminUsers(): Promise<AdminUser[]> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    return (store.users ?? []).map(sanitizePublicUser);
  }

  const pool = await getDbPool();
  const res = await pool.query(
    `SELECT * FROM admin_users ORDER BY created_at ASC`
  );
  return res.rows.map((r) => sanitizePublicUser(mapAdminUserRow(r)));
}

export async function findAdminUserByEmail(
  email: string
): Promise<StoredAdminUser | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    return (store.users ?? []).find((u) => u.email === normalized) ?? null;
  }

  try {
    const pool = await getDbPool();
    const res = await pool.query(
      `SELECT * FROM admin_users WHERE LOWER(email) = $1 LIMIT 1`,
      [normalized]
    );
    if ((res.rowCount ?? 0) === 0) return null;
    return mapAdminUserRow(res.rows[0]);
  } catch {
    return null;
  }
}

export async function upsertAdminUser(
  input: {
    id?: string;
    email: string;
    fullName: string;
    role: AdminRole;
    permissions?: AdminPermission[];
    status?: "active" | "suspended";
    password?: string;
  },
  actorEmail: string
): Promise<AdminUser> {
  const email = input.email.trim().toLowerCase();
  const localStoredUser = !isDatabaseConfigured()
    ? (readLocalStore().users ?? []).find(
        (u) => (input.id ? u.id === input.id : u.email === email)
      )
    : undefined;
  const existing = input.id
    ? (await listAdminUsers()).find((u) => u.id === input.id)
    : await findAdminUserByEmail(email);

  const permissions =
    Array.isArray(input.permissions) && input.permissions.length > 0
      ? input.permissions
      : ROLE_DEFAULT_PERMISSIONS[input.role];

  const passwordHash = input.password
    ? hashPassword(input.password)
    : localStoredUser?.passwordHash ||
      (existing && "passwordHash" in existing
        ? (existing as StoredAdminUser).passwordHash
        : (await findAdminUserByEmail(email))?.passwordHash) ||
      hashPassword(crypto.randomBytes(18).toString("hex"));

  const now = new Date().toISOString();
  const record: StoredAdminUser = {
    id: existing?.id || input.id || makeId("usr"),
    email,
    fullName: input.fullName.trim(),
    role: input.role,
    permissions,
    status: input.status ?? existing?.status ?? "active",
    passwordHash,
    lastLoginAt: existing?.lastLoginAt ?? null,
    createdBy: existing?.createdBy ?? actorEmail,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const users = [...(store.users ?? [])];
    const idx = users.findIndex((u) => u.id === record.id || u.email === email);
    if (idx >= 0) users[idx] = record;
    else users.push(record);
    store.users = users;
    writeLocalStore(store);
    return sanitizePublicUser(record);
  }

  const pool = await getDbPool();
  const res = await pool.query(
    `
    INSERT INTO admin_users (
      id, email, full_name, role, permissions, status, password_hash, created_by, created_at, updated_at
    )
    VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,NOW(),NOW())
    ON CONFLICT (id) DO UPDATE SET
      email = EXCLUDED.email,
      full_name = EXCLUDED.full_name,
      role = EXCLUDED.role,
      permissions = EXCLUDED.permissions,
      status = EXCLUDED.status,
      password_hash = CASE WHEN $9 THEN EXCLUDED.password_hash ELSE admin_users.password_hash END,
      updated_at = NOW()
    RETURNING *
    `,
    [
      record.id,
      record.email,
      record.fullName,
      record.role,
      JSON.stringify(record.permissions),
      record.status,
      record.passwordHash,
      record.createdBy,
      Boolean(input.password),
    ]
  );
  return sanitizePublicUser(mapAdminUserRow(res.rows[0]));
}

export async function recordUserLogin(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    store.users = (store.users ?? []).map((u) =>
      u.email === normalized ? { ...u, lastLoginAt: new Date().toISOString() } : u
    );
    writeLocalStore(store);
    return;
  }

  try {
    const pool = await getDbPool();
    await pool.query(
      `UPDATE admin_users SET last_login_at = NOW() WHERE LOWER(email) = $1`,
      [normalized]
    );
  } catch {
    // ignore non-fatal login timestamp update
  }
}

export async function deleteAdminUser(id: string): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    const users = store.users ?? [];
    const next = users.filter((u) => u.id !== id);
    if (next.length === users.length) return false;
    store.users = next;
    writeLocalStore(store);
    return true;
  }

  const pool = await getDbPool();
  const res = await pool.query(`DELETE FROM admin_users WHERE id = $1`, [id]);
  return (res.rowCount ?? 0) > 0;
}

// ---------------------------------------------------------------------------
// Visitor & Traffic Analytics
// ---------------------------------------------------------------------------

export async function recordAnalyticsEvent(input: {
  path: string;
  referrer: string;
  userAgentType: "desktop" | "mobile" | "tablet";
  sessionHash: string;
}): Promise<void> {
  const evt: StoredAnalyticsEvent = {
    id: makeId("evt"),
    path: input.path.slice(0, 200),
    referrer: input.referrer.slice(0, 300),
    userAgentType: input.userAgentType,
    sessionHash: input.sessionHash,
    createdAt: new Date().toISOString(),
  };

  if (!isDatabaseConfigured()) {
    const store = readLocalStore();
    store.analyticsEvents = [evt, ...(store.analyticsEvents ?? [])].slice(
      0,
      5000
    );
    writeLocalStore(store);
    return;
  }

  try {
    const pool = await getDbPool();
    await pool.query(
      `
      INSERT INTO analytics_events (id, path, referrer, user_agent_type, session_hash, created_at)
      VALUES ($1,$2,$3,$4,$5,NOW())
      `,
      [evt.id, evt.path, evt.referrer, evt.userAgentType, evt.sessionHash]
    );
  } catch {
    // ignore non-fatal analytics failures
  }
}

export async function getAnalyticsSummary(): Promise<AnalyticsSummary> {
  const now = Date.now();
  const dayMs = 86_400_000;
  const days14: string[] = [];
  for (let i = 13; i >= 0; i--) {
    days14.push(new Date(now - i * dayMs).toISOString().slice(0, 10));
  }

  if (!isDatabaseConfigured()) {
    const local = readLocalStore();
    const eventsV2 = (local.analyticsEventsV2 ?? []).filter(
      (e) => e.eventType === "page_view"
    );
    const fallbackLegacy = eventsV2.length > 0 ? [] : local.analyticsEvents ?? [];
    const combined =
      eventsV2.length > 0
        ? eventsV2.map((e) => ({
            path: e.path,
            userAgentType: e.userAgentType,
            visitorKey: e.visitorId || e.sessionHash,
            createdAt: e.createdAt,
          }))
        : fallbackLegacy.map((e) => ({
            path: e.path,
            userAgentType: e.userAgentType,
            visitorKey: e.sessionHash,
            createdAt: e.createdAt,
          }));

    const sessions = new Set(combined.map((e) => e.visitorKey));
    const views7 = combined.filter(
      (e) => now - new Date(e.createdAt).getTime() <= 7 * dayMs
    ).length;
    const views30 = combined.filter(
      (e) => now - new Date(e.createdAt).getTime() <= 30 * dayMs
    ).length;

    const dailyMap = new Map<string, { views: number; sessions: Set<string> }>();
    days14.forEach((d) => dailyMap.set(d, { views: 0, sessions: new Set() }));

    const pageCounts = new Map<string, number>();
    const deviceCounts = new Map<string, number>();

    for (const e of combined) {
      const d = e.createdAt.slice(0, 10);
      const bucket = dailyMap.get(d);
      if (bucket) {
        bucket.views += 1;
        bucket.sessions.add(e.visitorKey);
      }
      pageCounts.set(e.path, (pageCounts.get(e.path) ?? 0) + 1);
      deviceCounts.set(
        e.userAgentType,
        (deviceCounts.get(e.userAgentType) ?? 0) + 1
      );
    }

    return {
      totalViews: combined.length,
      uniqueVisitors: sessions.size,
      viewsLast7Days: views7,
      viewsLast30Days: views30,
      dailySeries: days14.map((date) => ({
        date,
        views: dailyMap.get(date)?.views ?? 0,
        visitors: dailyMap.get(date)?.sessions.size ?? 0,
      })),
      topPages: [...pageCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([path, views]) => ({ path, views })),
      deviceBreakdown: [...deviceCounts.entries()].map(([device, count]) => ({
        device,
        count,
      })),
    };
  }

  const pool = await getDbPool();
  const [totalsRes, dailyRes, topRes, devRes] = await Promise.all([
    pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS total_views,
        COUNT(DISTINCT COALESCE(NULLIF(visitor_id, ''), session_hash)) FILTER (WHERE event_type = 'page_view')::int AS unique_visitors,
        COUNT(*) FILTER (WHERE event_type = 'page_view' AND created_at >= NOW() - INTERVAL '7 days')::int AS views_7d,
        COUNT(*) FILTER (WHERE event_type = 'page_view' AND created_at >= NOW() - INTERVAL '30 days')::int AS views_30d
      FROM analytics_events
    `),
    pool.query(`
      SELECT
        to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
        COUNT(*)::int AS views,
        COUNT(DISTINCT COALESCE(NULLIF(visitor_id, ''), session_hash))::int AS visitors
      FROM analytics_events
      WHERE event_type = 'page_view' AND created_at >= NOW() - INTERVAL '14 days'
      GROUP BY 1
      ORDER BY 1 ASC
    `),
    pool.query(`
      SELECT path, COUNT(*)::int AS views
      FROM analytics_events
      WHERE event_type = 'page_view'
      GROUP BY path
      ORDER BY views DESC
      LIMIT 8
    `),
    pool.query(`
      SELECT user_agent_type AS device, COUNT(*)::int AS count
      FROM analytics_events
      WHERE event_type = 'page_view'
      GROUP BY user_agent_type
    `),
  ]);

  const dailyByDate = new Map<string, { views: number; visitors: number }>();
  for (const row of dailyRes.rows) {
    dailyByDate.set(String(row.day), {
      views: Number(row.views ?? 0),
      visitors: Number(row.visitors ?? 0),
    });
  }

  const totals = totalsRes.rows[0] ?? {};
  return {
    totalViews: Number(totals.total_views ?? 0),
    uniqueVisitors: Number(totals.unique_visitors ?? 0),
    viewsLast7Days: Number(totals.views_7d ?? 0),
    viewsLast30Days: Number(totals.views_30d ?? 0),
    dailySeries: days14.map((date) => ({
      date,
      views: dailyByDate.get(date)?.views ?? 0,
      visitors: dailyByDate.get(date)?.visitors ?? 0,
    })),
    topPages: topRes.rows.map((r) => ({
      path: String(r.path),
      views: Number(r.views ?? 0),
    })),
    deviceBreakdown: devRes.rows.map((r) => ({
      device: String(r.device),
      count: Number(r.count ?? 0),
    })),
  };
}
