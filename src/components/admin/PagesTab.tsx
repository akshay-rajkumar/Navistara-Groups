"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Clock,
  ExternalLink,
  Eye,
  FileText,
  History,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type {
  ContentRevision,
  CustomPageBlock,
  PageLayout,
  SitePage,
} from "@/lib/cms-types";
import {
  canAccess,
  ConfirmDialog,
  MediaPickerModal,
  readJsonSafe,
  type ActiveAdminSessionUser,
} from "@/components/admin/AdminShared";

const LAYOUTS: Array<{ id: PageLayout; label: string }> = [
  { id: "standard", label: "Standard Layout" },
  { id: "landing", label: "Landing Page" },
  { id: "editorial", label: "Editorial / Document" },
  { id: "grid", label: "Cards Grid" },
];

export function PagesTab({
  currentUser,
  onToast,
}: {
  currentUser: ActiveAdminSessionUser | null;
  onToast: (t: { type: "ok" | "err"; text: string }) => void;
}) {
  const [pages, setPages] = useState<SitePage[]>([]);
  const [query, setQuery] = useState("");
  const [pageNum, setPageNum] = useState(1);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<SitePage | null>(null);
  const [keywordsText, setKeywordsText] = useState("");
  const [revisions, setRevisions] = useState<ContentRevision[]>([]);
  const [revTarget, setRevTarget] = useState<SitePage | null>(null);
  const [mediaTarget, setMediaTarget] = useState<
    "og_image" | { blockIdx: number } | null
  >(null);
  const [confirmDelete, setConfirmDelete] = useState<SitePage | null>(null);

  const canManage = canAccess(currentUser, "manage_pages");
  const canPublish = canAccess(currentUser, "publish_content");
  const pageSize = 8;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/pages", { cache: "no-store" });
      const data = await readJsonSafe(res);
      if (res.ok && data.ok) {
        setPages(data.pages || []);
      }
    } catch {
      onToast({ type: "err", text: "Failed to load website pages." });
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openEditor = (p: SitePage) => {
    const activeBlocks = p.draftBlocks ?? p.blocks;
    setEditing({ ...p, blocks: activeBlocks.map((b) => ({ ...b })) });
    setKeywordsText((p.seoKeywords || []).join(", "));
  };

  const openNewPage = () => {
    openEditor({
      id: "",
      slug: "/new-page",
      title: "",
      subtitle: "",
      heroHeading: "",
      heroDescription: "",
      layout: "standard",
      status: "draft",
      isVisible: true,
      isSystem: false,
      publishedAt: null,
      scheduledFor: null,
      seoTitle: "",
      seoDescription: "",
      seoKeywords: [],
      ogImage: null,
      canonicalUrl: null,
      blocks: [
        {
          id: `blk-${Date.now()}`,
          type: "rich_text",
          heading: "Overview",
          body: "Write page content here...",
        },
      ],
      draftBlocks: null,
      sortOrder: pages.length + 1,
      deletedAt: null,
      updatedBy: null,
      updatedAt: null,
    });
  };

  const savePage = async (mode: "publish" | "draft" | "schedule") => {
    if (!editing) return;
    setSaving(true);
    try {
      const seoKeywords = keywordsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/admin/pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editing,
          seoKeywords,
          mode,
        }),
      });
      const data = await readJsonSafe(res);
      if (res.ok && data.ok) {
        onToast({
          type: "ok",
          text:
            mode === "draft"
              ? `Saved draft for "${data.page.title}".`
              : `Published "${data.page.title}" (${data.page.slug}).`,
        });
        setEditing(null);
        await load();
      } else {
        onToast({ type: "err", text: data.message || "Could not save page." });
      }
    } catch {
      onToast({ type: "err", text: "Network error while saving page." });
    } finally {
      setSaving(false);
    }
  };

  const loadRevisions = async (p: SitePage) => {
    setRevTarget(p);
    try {
      const res = await fetch(
        `/api/admin/audit?entityType=page&entityId=${encodeURIComponent(p.id)}`,
        { cache: "no-store" }
      );
      const data = await readJsonSafe(res);
      if (res.ok && data.ok) {
        setRevisions(data.revisions || []);
      } else {
        onToast({ type: "err", text: data.message || "Could not load revisions." });
      }
    } catch {
      onToast({ type: "err", text: "Network error loading revisions." });
    }
  };

  const restoreRevision = async (revisionId: string) => {
    try {
      const res = await fetch("/api/admin/pages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore_revision", revisionId }),
      });
      const data = await readJsonSafe(res);
      if (res.ok && data.ok) {
        onToast({ type: "ok", text: "Restored previously saved page version." });
        setRevTarget(null);
        await load();
      } else {
        onToast({ type: "err", text: data.message || "Restore failed." });
      }
    } catch {
      onToast({ type: "err", text: "Network error restoring revision." });
    }
  };

  const handleDelete = async (p: SitePage) => {
    try {
      const res = await fetch(`/api/admin/pages/${encodeURIComponent(p.id)}`, {
        method: "DELETE",
      });
      const data = await readJsonSafe(res);
      if (res.ok && data.ok) {
        onToast({ type: "ok", text: `Moved "${p.title}" to Trash.` });
        setConfirmDelete(null);
        await load();
      } else {
        onToast({ type: "err", text: data.message || "Delete failed." });
      }
    } catch {
      onToast({ type: "err", text: "Network error moving page to Trash." });
    }
  };

  const filtered = pages.filter(
    (p) =>
      !query.trim() ||
      p.title.toLowerCase().includes(query.toLowerCase()) ||
      p.slug.toLowerCase().includes(query.toLowerCase())
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((pageNum - 1) * pageSize, pageNum * pageSize);

  const inputClass =
    "w-full rounded-xl border border-platinum/20 bg-space/85 px-3.5 py-2 text-xs text-pure placeholder:text-platinum/40 focus:border-electric focus:outline-none";

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 rounded-xl border border-platinum/20 bg-space/70 px-3 py-2">
          <Search className="h-4 w-4 text-platinum/60" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPageNum(1);
            }}
            placeholder="Search pages by title or slug..."
            className="w-56 bg-transparent text-xs text-pure placeholder:text-platinum/45 focus:outline-none"
          />
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openNewPage}
            className="inline-flex items-center gap-1.5 rounded-full bg-gold px-5 py-2 text-xs font-bold uppercase tracking-wider text-space hover:opacity-90 transition"
          >
            <Plus className="h-4 w-4" />
            <span>Create Page</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="glass-panel rounded-2xl p-10 text-center text-xs text-platinum">
          Loading managed pages...
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {paged.map((p) => (
            <div
              key={p.id}
              className={`gradient-border-card p-6 flex flex-col justify-between ${
                !p.isVisible ? "opacity-60" : ""
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs text-electric">
                    <FileText className="h-3.5 w-3.5" />
                    <span>{p.slug}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {p.isSystem && (
                      <span className="rounded-full border border-pure/15 px-2 py-0.5 text-[10px] text-platinum/70">
                        System
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        p.status === "published" && p.isVisible
                          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-400/35"
                          : "bg-pure/10 text-platinum border border-pure/20"
                      }`}
                    >
                      {p.isVisible ? p.status : "hidden"}
                    </span>
                  </div>
                </div>

                <h3 className="mt-3 font-display text-xl font-bold text-pure">
                  {p.title}
                </h3>
                <p className="mt-1 text-xs text-gold">
                  SEO: {p.seoTitle || p.title}
                </p>
                <p className="mt-2 line-clamp-2 text-xs text-platinum/80">
                  {p.seoDescription || p.heroDescription || "No meta description set."}
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-pure/10 pt-4">
                <a
                  href={`${p.slug}${p.draftBlocks ? "?previewDraft=1" : ""}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-platinum hover:text-gold"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>View / Preview</span>
                  <ExternalLink className="h-3 w-3" />
                </a>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadRevisions(p)}
                    className="inline-flex items-center gap-1 rounded-full border border-pure/15 px-3 py-1 text-xs text-platinum hover:border-electric"
                  >
                    <History className="h-3 w-3" />
                    <span>History</span>
                  </button>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => openEditor(p)}
                      className="inline-flex items-center gap-1 rounded-full border border-electric/40 bg-electric/10 px-3 py-1 text-xs text-[#9bc0ff] hover:bg-electric hover:text-pure"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                  )}
                  {canManage && !p.isSystem && (
                    <button
                      type="button"
                      aria-label={`Delete ${p.title}`}
                      onClick={() => setConfirmDelete(p)}
                      className="rounded-full border border-red-400/30 p-1.5 text-red-300 hover:bg-red-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={pageNum <= 1}
            onClick={() => setPageNum((n) => n - 1)}
            className="rounded-full border border-platinum/20 px-3 py-1 text-xs text-platinum disabled:opacity-40"
          >
            Prev
          </button>
          <span className="text-xs text-platinum/75">
            Page {pageNum} of {totalPages}
          </span>
          <button
            type="button"
            disabled={pageNum >= totalPages}
            onClick={() => setPageNum((n) => n + 1)}
            className="rounded-full border border-platinum/20 px-3 py-1 text-xs text-platinum disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      {/* Page Editor Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="!mt-0 fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto bg-black/80 p-4 sm:items-center backdrop-blur-md"
        >
          <div className="glass-panel-gold my-auto w-full max-w-3xl rounded-3xl p-6 md:p-8 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-pure">
                {editing.id ? `Edit Page: ${editing.title}` : "Create New Page"}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-full border border-platinum/20 p-2 text-platinum hover:text-pure"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Page Title
                </label>
                <input
                  type="text"
                  value={editing.title}
                  onChange={(e) =>
                    setEditing({ ...editing, title: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  URL Slug
                </label>
                <input
                  type="text"
                  disabled={editing.isSystem}
                  value={editing.slug}
                  onChange={(e) =>
                    setEditing({ ...editing, slug: e.target.value })
                  }
                  placeholder="/about-us"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Layout
                </label>
                <select
                  value={editing.layout}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      layout: e.target.value as PageLayout,
                    })
                  }
                  className={inputClass}
                >
                  {LAYOUTS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Subtitle / Badge
                </label>
                <input
                  type="text"
                  value={editing.subtitle}
                  onChange={(e) =>
                    setEditing({ ...editing, subtitle: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Hero Heading
                </label>
                <input
                  type="text"
                  value={editing.heroHeading}
                  onChange={(e) =>
                    setEditing({ ...editing, heroHeading: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Hero Description
              </label>
              <textarea
                rows={2}
                value={editing.heroDescription}
                onChange={(e) =>
                  setEditing({ ...editing, heroDescription: e.target.value })
                }
                className={inputClass}
              />
            </div>

            {/* Page SEO */}
            <div className="rounded-2xl border border-pure/10 bg-midnight/40 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-gold">
                Page SEO & Metadata
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="SEO Title"
                  value={editing.seoTitle}
                  onChange={(e) =>
                    setEditing({ ...editing, seoTitle: e.target.value })
                  }
                  className={inputClass}
                />
                <input
                  type="text"
                  placeholder="Keywords (comma separated)"
                  value={keywordsText}
                  onChange={(e) => setKeywordsText(e.target.value)}
                  className={inputClass}
                />
              </div>
              <textarea
                rows={2}
                placeholder="SEO Meta Description"
                value={editing.seoDescription}
                onChange={(e) =>
                  setEditing({ ...editing, seoDescription: e.target.value })
                }
                className={inputClass}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Open Graph Image URL"
                    value={editing.ogImage || ""}
                    onChange={(e) =>
                      setEditing({ ...editing, ogImage: e.target.value || null })
                    }
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={() => setMediaTarget("og_image")}
                    className="shrink-0 rounded-xl border border-gold/40 bg-gold/10 px-3 text-xs text-gold"
                  >
                    Media
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Canonical URL (optional)"
                  value={editing.canonicalUrl || ""}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      canonicalUrl: e.target.value || null,
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            {/* Dynamic Page Blocks */}
            <div className="rounded-2xl border border-pure/10 bg-midnight/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-electric">
                  Page Content Blocks ({editing.blocks.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      blocks: [
                        ...editing.blocks,
                        {
                          id: `blk-${Date.now()}`,
                          type: "rich_text",
                          heading: "New Section Block",
                          body: "",
                        },
                      ],
                    })
                  }
                  className="rounded-full bg-electric px-3 py-1 text-[11px] font-semibold text-pure"
                >
                  + Add Block
                </button>
              </div>
              {editing.blocks.map((blk, bIdx) => (
                <div
                  key={blk.id || bIdx}
                  className="rounded-xl border border-pure/10 bg-space/70 p-3 space-y-2"
                >
                  <div className="grid gap-2 sm:grid-cols-3">
                    <select
                      value={blk.type}
                      onChange={(e) => {
                        const next = [...editing.blocks];
                        next[bIdx] = {
                          ...blk,
                          type: e.target.value as CustomPageBlock["type"],
                        };
                        setEditing({ ...editing, blocks: next });
                      }}
                      className={inputClass}
                    >
                      <option value="rich_text">Rich Text</option>
                      <option value="banner">Banner</option>
                      <option value="media">Media</option>
                      <option value="cta">CTA</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Block Heading"
                      value={blk.heading}
                      onChange={(e) => {
                        const next = [...editing.blocks];
                        next[bIdx] = { ...blk, heading: e.target.value };
                        setEditing({ ...editing, blocks: next });
                      }}
                      className={`${inputClass} sm:col-span-2`}
                    />
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Block Content"
                    value={blk.body || ""}
                    onChange={(e) => {
                      const next = [...editing.blocks];
                      next[bIdx] = { ...blk, body: e.target.value };
                      setEditing({ ...editing, blocks: next });
                    }}
                    className={inputClass}
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Block Image URL"
                        value={blk.imageUrl || ""}
                        onChange={(e) => {
                          const next = [...editing.blocks];
                          next[bIdx] = {
                            ...blk,
                            imageUrl: e.target.value || null,
                          };
                          setEditing({ ...editing, blocks: next });
                        }}
                        className={inputClass}
                      />
                      <button
                        type="button"
                        onClick={() => setMediaTarget({ blockIdx: bIdx })}
                        className="shrink-0 rounded-xl border border-gold/40 px-2.5 text-[11px] text-gold"
                      >
                        Media
                      </button>
                    </div>
                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...editing,
                            blocks: editing.blocks.filter((_, i) => i !== bIdx),
                          })
                        }
                        className="text-[11px] text-red-300 hover:underline"
                      >
                        Remove Block
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 items-center border-t border-pure/10 pt-3">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-[11px] uppercase text-platinum/75">
                  <Clock className="h-3 w-3 text-gold" />
                  <span>Schedule Publish (Optional)</span>
                </label>
                <input
                  type="datetime-local"
                  value={
                    editing.scheduledFor
                      ? editing.scheduledFor.slice(0, 16)
                      : ""
                  }
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      scheduledFor: e.target.value
                        ? new Date(e.target.value).toISOString()
                        : null,
                    })
                  }
                  className={inputClass}
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-pure pt-4">
                <input
                  type="checkbox"
                  checked={editing.isVisible}
                  onChange={(e) =>
                    setEditing({ ...editing, isVisible: e.target.checked })
                  }
                  className="h-4 w-4 accent-gold"
                />
                <span>Page visible on public website</span>
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => savePage("draft")}
                className="rounded-full border border-electric/50 bg-electric/10 px-4 py-2 text-xs font-semibold text-[#9bc0ff] hover:bg-electric hover:text-pure"
              >
                Save as Draft
              </button>
              {canPublish && editing.scheduledFor && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => savePage("schedule")}
                  className="rounded-full border border-gold/50 bg-gold/10 px-4 py-2 text-xs font-semibold text-gold hover:bg-gold hover:text-space"
                >
                  Schedule
                </button>
              )}
              {canPublish && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => savePage("publish")}
                  className="rounded-full bg-gold px-5 py-2 text-xs font-bold uppercase tracking-wider text-space hover:opacity-90"
                >
                  {saving ? "Saving..." : "Publish Page"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Revisions Modal */}
      {revTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
        >
          <div className="w-full max-w-xl rounded-3xl border border-platinum/20 bg-space p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-pure">
                Revisions: {revTarget.title}
              </h3>
              <button
                type="button"
                onClick={() => setRevTarget(null)}
                className="rounded-full border border-platinum/20 p-1.5 text-platinum"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {revisions.length === 0 ? (
              <p className="py-6 text-center text-xs text-platinum/70">
                No previous revisions saved yet.
              </p>
            ) : (
              <div className="max-h-80 overflow-y-auto space-y-2.5">
                {revisions.map((rev) => (
                  <div
                    key={rev.id}
                    className="flex items-center justify-between rounded-xl border border-pure/10 bg-midnight/50 p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-pure">
                        {rev.note || "Page Snapshot"}
                      </p>
                      <p className="text-[11px] text-platinum/65">
                        {rev.createdBy} ·{" "}
                        {new Date(rev.createdAt).toLocaleString()}
                      </p>
                    </div>
                    {canPublish && (
                      <button
                        type="button"
                        onClick={() => restoreRevision(rev.id)}
                        className="rounded-full border border-gold/45 bg-gold/10 px-3 py-1 text-[11px] font-semibold text-gold hover:bg-gold hover:text-space"
                      >
                        Restore
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <MediaPickerModal
        open={Boolean(mediaTarget)}
        onClose={() => setMediaTarget(null)}
        onSelect={(asset) => {
          if (!editing) return;
          if (mediaTarget === "og_image") {
            setEditing({ ...editing, ogImage: asset.url });
          } else if (
            mediaTarget &&
            typeof mediaTarget === "object" &&
            "blockIdx" in mediaTarget
          ) {
            const next = [...editing.blocks];
            next[mediaTarget.blockIdx] = {
              ...next[mediaTarget.blockIdx],
              imageUrl: asset.url,
            };
            setEditing({ ...editing, blocks: next });
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Move Page to Trash?"
        message={`"${confirmDelete?.title}" (${confirmDelete?.slug}) will be unpublished and moved to Trash.`}
        confirmLabel="Move to Trash"
        danger
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && handleDelete(confirmDelete)}
      />
    </div>
  );
}
