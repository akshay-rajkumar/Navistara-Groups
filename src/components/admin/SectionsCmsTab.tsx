"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Eye,
  EyeOff,
  ExternalLink,
  History,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type {
  ContentRevision,
  SectionCardItem,
  SectionType,
  SiteSection,
} from "@/lib/cms-types";
import { COMPANY_CONFIG } from "@/config/company";
import {
  canAccess,
  ConfirmDialog,
  MediaPickerModal,
  readJsonSafe,
  type ActiveAdminSessionUser,
} from "@/components/admin/AdminShared";

const SECTION_TYPES: Array<{ id: SectionType; label: string }> = [
  { id: "banner", label: "Hero / Promo Banner" },
  { id: "slider", label: "Interactive Slider" },
  { id: "cards", label: "Cards Grid" },
  { id: "rich_text", label: "Editorial / Rich Text" },
  { id: "cta", label: "Call To Action" },
  { id: "media", label: "Media Showcase (Image/Video)" },
];

export function SectionsCmsTab({
  currentUser,
  onToast,
}: {
  currentUser: ActiveAdminSessionUser | null;
  onToast: (t: { type: "ok" | "err"; text: string }) => void;
}) {
  const [sections, setSections] = useState<SiteSection[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<SiteSection | null>(null);
  const [paragraphsText, setParagraphsText] = useState("");
  const [statsJson, setStatsJson] = useState("");
  const [valuesJson, setValuesJson] = useState("");
  const [cardsList, setCardsList] = useState<SectionCardItem[]>([]);
  const [revisions, setRevisions] = useState<ContentRevision[]>([]);
  const [showRevisionsFor, setShowRevisionsFor] = useState<SiteSection | null>(
    null
  );
  const [mediaTarget, setMediaTarget] = useState<
    "main_image" | "founder_portrait" | { cardIdx: number } | null
  >(null);
  const [confirmDelete, setConfirmDelete] = useState<SiteSection | null>(null);

  const canManage = canAccess(currentUser, "manage_content");
  const canPublish = canAccess(currentUser, "publish_content");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/sections", { cache: "no-store" });
      const data = await readJsonSafe(res);
      if (res.ok && data.ok) {
        setSections(data.sections || []);
      }
    } catch {
      onToast({ type: "err", text: "Could not load sections." });
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openEditor = (sec: SiteSection) => {
    const active = sec.draftContent ?? sec.content;
    setEditing({ ...sec, content: { ...active } });
    setParagraphsText((active.paragraphs || []).join("\n\n"));
    setStatsJson(
      active.verifiedStats ? JSON.stringify(active.verifiedStats, null, 2) : ""
    );
    setValuesJson(active.values ? JSON.stringify(active.values, null, 2) : "");
    setCardsList(active.slides ?? active.cards ?? []);
  };

  const openNewSection = () => {
    const fresh: SiteSection = {
      id: "",
      pageSlug: "/",
      sectionKey: "",
      sectionType: "banner",
      title: "",
      content: {
        badgeText: "Featured",
        heading: "",
        subheading: "",
        paragraphs: [],
        buttons: [{ label: "Learn More", href: "/#contact", variant: "gold" }],
      },
      draftContent: null,
      status: "draft",
      scheduledFor: null,
      isEnabled: true,
      sortOrder: sections.length + 1,
      deletedAt: null,
      updatedBy: null,
      updatedAt: null,
    };
    openEditor(fresh);
  };

  const saveSection = async (mode: "publish" | "draft" | "schedule") => {
    if (!editing) return;
    setSaving(true);
    try {
      const nextContent = { ...editing.content };
      if (paragraphsText.trim()) {
        nextContent.paragraphs = paragraphsText
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean);
      } else {
        delete nextContent.paragraphs;
      }

      if (statsJson.trim()) {
        try {
          nextContent.verifiedStats = JSON.parse(statsJson);
        } catch {
          onToast({ type: "err", text: "Verified stats JSON is invalid." });
          setSaving(false);
          return;
        }
      }

      if (valuesJson.trim()) {
        try {
          nextContent.values = JSON.parse(valuesJson);
        } catch {
          onToast({ type: "err", text: "Core values JSON is invalid." });
          setSaving(false);
          return;
        }
      }

      if (editing.sectionType === "slider") {
        nextContent.slides = cardsList;
      } else if (editing.sectionType === "cards") {
        nextContent.cards = cardsList;
      }

      const res = await fetch("/api/admin/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editing,
          content: nextContent,
          mode,
        }),
      });
      const data = await readJsonSafe(res);
      if (res.ok && data.ok) {
        onToast({
          type: "ok",
          text:
            mode === "draft"
              ? `Saved draft for "${data.section.title}".`
              : mode === "schedule"
              ? `Scheduled "${data.section.title}".`
              : `Published "${data.section.title}" to live website.`,
        });
        setEditing(null);
        await load();
      } else {
        onToast({ type: "err", text: data.message || "Failed to save section." });
      }
    } catch {
      onToast({ type: "err", text: "Network error saving section." });
    } finally {
      setSaving(false);
    }
  };

  const moveSection = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setSections(copy);

    const res = await fetch("/api/admin/sections", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reorder",
        orderedIds: copy.map((s) => s.id),
      }),
    });
    if (res.ok) {
      onToast({ type: "ok", text: "Updated homepage section order." });
      await load();
    } else {
      onToast({ type: "err", text: "Failed to save section order." });
      await load();
    }
  };

  const toggleEnabled = async (sec: SiteSection) => {
    const res = await fetch("/api/admin/sections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...sec,
        isEnabled: !sec.isEnabled,
        mode: "publish",
      }),
    });
    if (res.ok) {
      onToast({
        type: "ok",
        text: `"${sec.title}" ${!sec.isEnabled ? "enabled" : "disabled"}.`,
      });
      await load();
    }
  };

  const loadRevisions = async (sec: SiteSection) => {
    setShowRevisionsFor(sec);
    try {
      const res = await fetch(
        `/api/admin/audit?entityType=section&entityId=${encodeURIComponent(sec.id)}`,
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
      const res = await fetch("/api/admin/sections", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore_revision", revisionId }),
      });
      const data = await readJsonSafe(res);
      if (res.ok && data.ok) {
        onToast({ type: "ok", text: "Restored previously saved section version." });
        setShowRevisionsFor(null);
        await load();
      } else {
        onToast({ type: "err", text: data.message || "Restore failed." });
      }
    } catch {
      onToast({ type: "err", text: "Network error restoring revision." });
    }
  };

  const handleSoftDelete = async (sec: SiteSection) => {
    try {
      const res = await fetch(`/api/admin/sections/${encodeURIComponent(sec.id)}`, {
        method: "DELETE",
      });
      const data = await readJsonSafe(res);
      if (res.ok && data.ok) {
        onToast({ type: "ok", text: `Moved "${sec.title}" to Trash.` });
        setConfirmDelete(null);
        await load();
      } else {
        onToast({ type: "err", text: data.message || "Delete failed." });
      }
    } catch {
      onToast({ type: "err", text: "Network error moving section to Trash." });
    }
  };

  const filtered = sections.filter(
    (s) =>
      !query.trim() ||
      s.title.toLowerCase().includes(query.toLowerCase()) ||
      s.sectionKey.toLowerCase().includes(query.toLowerCase())
  );

  const inputClass =
    "w-full rounded-xl border border-platinum/20 bg-space/85 px-3.5 py-2 text-xs text-pure placeholder:text-platinum/40 focus:border-electric focus:outline-none";

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-platinum/20 bg-space/70 px-3 py-2">
            <Search className="h-4 w-4 text-platinum/60" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search sections..."
              className="w-48 bg-transparent text-xs text-pure placeholder:text-platinum/45 focus:outline-none"
            />
          </div>
          <a
            href="/?previewDraft=1"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-gold/45 bg-gold/10 px-4 py-1.5 text-xs font-medium text-gold hover:bg-gold hover:text-space transition"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Preview Drafts Live</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openNewSection}
            className="inline-flex items-center gap-1.5 rounded-full bg-gold px-5 py-2 text-xs font-bold uppercase tracking-wider text-space hover:opacity-90 transition"
          >
            <Plus className="h-4 w-4" />
            <span>Create New Section</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="glass-panel rounded-2xl p-10 text-center text-xs text-platinum">
          Loading website sections...
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((sec, idx) => (
            <div
              key={sec.id}
              className={`gradient-border-card p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between ${
                !sec.isEnabled ? "opacity-60" : ""
              }`}
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-bold text-gold">
                    #{sec.sortOrder}
                  </span>
                  <span className="rounded-full border border-pure/15 bg-space px-2.5 py-0.5 text-[10px] font-mono uppercase text-platinum">
                    {sec.pageSlug} · {sec.sectionKey}
                  </span>
                  <span className="rounded-full border border-electric/35 bg-electric/10 px-2.5 py-0.5 text-[10px] uppercase text-[#9bc0ff]">
                    {sec.sectionType}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                      sec.status === "published"
                        ? "bg-emerald-500/15 text-emerald-300 border border-emerald-400/35"
                        : sec.status === "scheduled"
                        ? "bg-gold/15 text-gold border border-gold/40"
                        : "bg-pure/10 text-platinum border border-pure/20"
                    }`}
                  >
                    {sec.status}
                  </span>
                  {sec.draftContent && (
                    <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">
                      Unpublished Draft
                    </span>
                  )}
                </div>
                <h3 className="font-display text-lg font-bold text-pure">
                  {sec.title}
                </h3>
                {sec.content.heading && (
                  <p className="truncate text-xs text-platinum/75">
                    Heading: {sec.content.heading}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {canManage && !query.trim() && (
                  <>
                    <button
                      type="button"
                      title="Move up"
                      disabled={idx === 0}
                      onClick={() => moveSection(idx, -1)}
                      className="rounded-full border border-pure/15 p-1.5 text-platinum hover:border-electric hover:text-pure disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Move down"
                      disabled={idx === filtered.length - 1}
                      onClick={() => moveSection(idx, 1)}
                      className="rounded-full border border-pure/15 p-1.5 text-platinum hover:border-electric hover:text-pure disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}

                {canPublish && (
                  <button
                    type="button"
                    onClick={() => toggleEnabled(sec)}
                    className="inline-flex items-center gap-1 rounded-full border border-pure/15 px-3 py-1 text-xs text-platinum hover:border-gold hover:text-gold"
                  >
                    {sec.isEnabled ? (
                      <>
                        <EyeOff className="h-3 w-3" />
                        <span>Disable</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3 w-3" />
                        <span>Enable</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => loadRevisions(sec)}
                  className="inline-flex items-center gap-1 rounded-full border border-pure/15 px-3 py-1 text-xs text-platinum hover:border-electric"
                >
                  <History className="h-3 w-3" />
                  <span>History</span>
                </button>

                {canManage && (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditor(sec)}
                      className="inline-flex items-center gap-1 rounded-full border border-electric/40 bg-electric/10 px-3 py-1 text-xs text-[#9bc0ff] hover:bg-electric hover:text-pure"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${sec.title}`}
                      onClick={() => setConfirmDelete(sec)}
                      className="rounded-full border border-red-400/30 p-1.5 text-red-300 hover:bg-red-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Section Editor Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="!mt-0 fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto bg-black/80 p-4 sm:items-center backdrop-blur-md"
        >
          <div className="glass-panel-gold my-auto w-full max-w-3xl rounded-3xl p-6 md:p-8 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-pure">
                  {editing.id ? `Edit Section: ${editing.title}` : "New Website Section"}
                </h2>
                <p className="text-xs text-platinum/70">
                  Save as Draft to preview safely, Schedule, or Publish live immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-full border border-platinum/20 p-2 text-platinum hover:text-pure"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Section Title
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
                  Section Key / Anchor
                </label>
                <input
                  type="text"
                  disabled={editing.sectionType === "builtin"}
                  value={editing.sectionKey}
                  onChange={(e) =>
                    setEditing({ ...editing, sectionKey: e.target.value })
                  }
                  placeholder="promo-banner"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Page Slug
                </label>
                <input
                  type="text"
                  value={editing.pageSlug}
                  onChange={(e) =>
                    setEditing({ ...editing, pageSlug: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Section Type
                </label>
                <select
                  disabled={editing.sectionType === "builtin"}
                  value={editing.sectionType}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      sectionType: e.target.value as SectionType,
                    })
                  }
                  className={inputClass}
                >
                  {editing.sectionType === "builtin" && (
                    <option value="builtin">Built-in Core Section</option>
                  )}
                  {SECTION_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Sort Order
                </label>
                <input
                  type="number"
                  value={editing.sortOrder}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      sortOrder: Number(e.target.value) || 1,
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Badge / Eyebrow Text
                </label>
                <input
                  type="text"
                  value={editing.content.badgeText || ""}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      content: { ...editing.content, badgeText: e.target.value },
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Main Heading
                </label>
                <input
                  type="text"
                  value={editing.content.heading || ""}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      content: { ...editing.content, heading: e.target.value },
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Subtitle / Subheading
              </label>
              <input
                type="text"
                value={editing.content.subheading || ""}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    content: { ...editing.content, subheading: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Paragraphs (Separate blocks with a blank line)
              </label>
              <textarea
                rows={4}
                value={paragraphsText}
                onChange={(e) => setParagraphsText(e.target.value)}
                className={inputClass}
              />
            </div>

            {editing.sectionKey === "vision" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                    Vision Statement
                  </label>
                  <textarea
                    rows={3}
                    value={editing.content.vision || ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        content: { ...editing.content, vision: e.target.value },
                      })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                    Mission Statement
                  </label>
                  <textarea
                    rows={3}
                    value={editing.content.mission || ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        content: { ...editing.content, mission: e.target.value },
                      })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            {editing.sectionKey === "founder" && (
              <div className="rounded-2xl border border-pure/10 bg-midnight/40 p-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Founder Name"
                    value={editing.content.founder?.founderName || ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        content: {
                          ...editing.content,
                          founder: {
                            founderName: e.target.value,
                            designation:
                              editing.content.founder?.designation || "",
                            portraitPath:
                              editing.content.founder?.portraitPath ?? null,
                            message: editing.content.founder?.message || "",
                          },
                        },
                      })
                    }
                    className={inputClass}
                  />
                  <input
                    type="text"
                    placeholder="Designation"
                    value={editing.content.founder?.designation || ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        content: {
                          ...editing.content,
                          founder: {
                            founderName:
                              editing.content.founder?.founderName || "",
                            designation: e.target.value,
                            portraitPath:
                              editing.content.founder?.portraitPath ?? null,
                            message: editing.content.founder?.message || "",
                          },
                        },
                      })
                    }
                    className={inputClass}
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Portrait Image URL"
                    value={editing.content.founder?.portraitPath || ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        content: {
                          ...editing.content,
                          founder: {
                            founderName:
                              editing.content.founder?.founderName || "",
                            designation:
                              editing.content.founder?.designation || "",
                            portraitPath: e.target.value || null,
                            message: editing.content.founder?.message || "",
                          },
                        },
                      })
                    }
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={() => setMediaTarget("founder_portrait")}
                    className="shrink-0 rounded-xl border border-gold/40 bg-gold/10 px-3 py-2 text-xs text-gold"
                  >
                    Pick Media
                  </button>
                </div>
                <textarea
                  rows={3}
                  placeholder="Founder Message / Quote"
                  value={editing.content.founder?.message || ""}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      content: {
                        ...editing.content,
                        founder: {
                          founderName:
                            editing.content.founder?.founderName || "",
                          designation:
                            editing.content.founder?.designation || "",
                          portraitPath:
                            editing.content.founder?.portraitPath ?? null,
                          message: e.target.value,
                        },
                      },
                    })
                  }
                  className={inputClass}
                />
              </div>
            )}

            {editing.sectionKey === "registration" && (
              <div className="rounded-2xl border border-pure/10 bg-midnight/40 p-4 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gold">
                  Udyam Registration Details
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                      Udyam Registration Number
                    </label>
                    <input
                      type="text"
                      value={
                        editing.content.registration?.udyamRegistrationNumber ??
                        COMPANY_CONFIG.registration.udyamRegistrationNumber
                      }
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          content: {
                            ...editing.content,
                            registration: {
                              ...COMPANY_CONFIG.registration,
                              ...(editing.content.registration || {}),
                              udyamRegistrationNumber: e.target.value,
                            },
                          },
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                      Verification Portal URL
                    </label>
                    <input
                      type="text"
                      value={
                        editing.content.registration?.verificationPortalUrl ??
                        COMPANY_CONFIG.registration.verificationPortalUrl
                      }
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          content: {
                            ...editing.content,
                            registration: {
                              ...COMPANY_CONFIG.registration,
                              ...(editing.content.registration || {}),
                              verificationPortalUrl: e.target.value,
                            },
                          },
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                      Enterprise Name
                    </label>
                    <input
                      type="text"
                      value={
                        editing.content.registration?.enterpriseName ??
                        COMPANY_CONFIG.registration.enterpriseName
                      }
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          content: {
                            ...editing.content,
                            registration: {
                              ...COMPANY_CONFIG.registration,
                              ...(editing.content.registration || {}),
                              enterpriseName: e.target.value,
                            },
                          },
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                      Classification
                    </label>
                    <input
                      type="text"
                      value={
                        editing.content.registration?.classification ??
                        COMPANY_CONFIG.registration.classification
                      }
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          content: {
                            ...editing.content,
                            registration: {
                              ...COMPANY_CONFIG.registration,
                              ...(editing.content.registration || {}),
                              classification: e.target.value,
                            },
                          },
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                      Major Activity
                    </label>
                    <input
                      type="text"
                      value={
                        editing.content.registration?.majorActivity ??
                        COMPANY_CONFIG.registration.majorActivity
                      }
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          content: {
                            ...editing.content,
                            registration: {
                              ...COMPANY_CONFIG.registration,
                              ...(editing.content.registration || {}),
                              majorActivity: e.target.value,
                            },
                          },
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                      Registered Location
                    </label>
                    <input
                      type="text"
                      value={
                        editing.content.registration?.registeredLocation ??
                        COMPANY_CONFIG.registration.registeredLocation
                      }
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          content: {
                            ...editing.content,
                            registration: {
                              ...COMPANY_CONFIG.registration,
                              ...(editing.content.registration || {}),
                              registeredLocation: e.target.value,
                            },
                          },
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                      Enterprise Registration Date
                    </label>
                    <input
                      type="text"
                      value={
                        editing.content.registration?.enterpriseRegistrationDate ??
                        COMPANY_CONFIG.registration.enterpriseRegistrationDate
                      }
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          content: {
                            ...editing.content,
                            registration: {
                              ...COMPANY_CONFIG.registration,
                              ...(editing.content.registration || {}),
                              enterpriseRegistrationDate: e.target.value,
                            },
                          },
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                      Udyam Registration Date
                    </label>
                    <input
                      type="text"
                      value={
                        editing.content.registration?.udyamRegistrationDate ??
                        COMPANY_CONFIG.registration.udyamRegistrationDate
                      }
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          content: {
                            ...editing.content,
                            registration: {
                              ...COMPANY_CONFIG.registration,
                              ...(editing.content.registration || {}),
                              udyamRegistrationDate: e.target.value,
                            },
                          },
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            )}

            {(editing.sectionType === "banner" ||
              editing.sectionType === "media" ||
              editing.sectionType === "cta") && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Background / Media Image URL"
                    value={editing.content.imageUrl || ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        content: {
                          ...editing.content,
                          imageUrl: e.target.value || null,
                        },
                      })
                    }
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={() => setMediaTarget("main_image")}
                    className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-gold/40 bg-gold/10 px-3 py-2 text-xs text-gold"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>Pick</span>
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Video URL (MP4/WebM)"
                  value={editing.content.videoUrl || ""}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      content: {
                        ...editing.content,
                        videoUrl: e.target.value || null,
                      },
                    })
                  }
                  className={inputClass}
                />
              </div>
            )}

            {(editing.sectionType === "cards" ||
              editing.sectionType === "slider") && (
              <div className="rounded-2xl border border-pure/10 bg-midnight/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-gold">
                    {editing.sectionType === "slider" ? "Slides" : "Cards"} (
                    {cardsList.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCardsList((prev) => [
                        ...prev,
                        {
                          id: `item-${Date.now()}`,
                          title: "New Item",
                          description: "Item description",
                        },
                      ])
                    }
                    className="rounded-full bg-electric px-3 py-1 text-[11px] font-semibold text-pure"
                  >
                    + Add Item
                  </button>
                </div>
                {cardsList.map((card, cIdx) => (
                  <div
                    key={card.id || cIdx}
                    className="rounded-xl border border-pure/10 bg-space/70 p-3 space-y-2"
                  >
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        placeholder="Title"
                        value={card.title}
                        onChange={(e) => {
                          const next = [...cardsList];
                          next[cIdx] = { ...card, title: e.target.value };
                          setCardsList(next);
                        }}
                        className={inputClass}
                      />
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Image URL"
                          value={card.imageUrl || ""}
                          onChange={(e) => {
                            const next = [...cardsList];
                            next[cIdx] = {
                              ...card,
                              imageUrl: e.target.value || null,
                            };
                            setCardsList(next);
                          }}
                          className={inputClass}
                        />
                        <button
                          type="button"
                          onClick={() => setMediaTarget({ cardIdx: cIdx })}
                          className="shrink-0 rounded-xl border border-gold/40 px-2.5 text-[11px] text-gold"
                        >
                          Media
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Description"
                      value={card.description}
                      onChange={(e) => {
                        const next = [...cardsList];
                        next[cIdx] = { ...card, description: e.target.value };
                        setCardsList(next);
                      }}
                      className={inputClass}
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setCardsList((prev) =>
                            prev.filter((_, i) => i !== cIdx)
                          )
                        }
                        className="text-[11px] text-red-300 hover:underline"
                      >
                        Remove Item
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {statsJson && (
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Verified Stats (JSON)
                </label>
                <textarea
                  rows={4}
                  value={statsJson}
                  onChange={(e) => setStatsJson(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
            )}

            {valuesJson && (
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Core Values (JSON)
                </label>
                <textarea
                  rows={4}
                  value={valuesJson}
                  onChange={(e) => setValuesJson(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2 items-center border-t border-pure/10 pt-3">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-[11px] uppercase text-platinum/75">
                  <Clock className="h-3 w-3 text-gold" />
                  <span>Schedule Publish Time (Optional)</span>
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
                  checked={editing.isEnabled}
                  onChange={(e) =>
                    setEditing({ ...editing, isEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-gold"
                />
                <span>Section enabled on live website</span>
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => saveSection("draft")}
                className="rounded-full border border-electric/50 bg-electric/10 px-4 py-2 text-xs font-semibold text-[#9bc0ff] hover:bg-electric hover:text-pure transition"
              >
                Save as Draft
              </button>
              {canPublish && editing.scheduledFor && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveSection("schedule")}
                  className="rounded-full border border-gold/50 bg-gold/10 px-4 py-2 text-xs font-semibold text-gold hover:bg-gold hover:text-space transition"
                >
                  Schedule Publish
                </button>
              )}
              {canPublish && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveSection("publish")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gold px-5 py-2 text-xs font-bold uppercase tracking-wider text-space hover:opacity-90"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{saving ? "Saving..." : "Publish Live"}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Revision History Modal */}
      {showRevisionsFor && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
        >
          <div className="w-full max-w-xl rounded-3xl border border-platinum/20 bg-space p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-pure">
                Saved Revisions: {showRevisionsFor.title}
              </h3>
              <button
                type="button"
                onClick={() => setShowRevisionsFor(null)}
                className="rounded-full border border-platinum/20 p-1.5 text-platinum"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {revisions.length === 0 ? (
              <p className="py-6 text-center text-xs text-platinum/70">
                No previous revisions saved yet for this section.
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
                        {rev.note || "Saved Snapshot"}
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
          if (mediaTarget === "main_image") {
            setEditing({
              ...editing,
              content: { ...editing.content, imageUrl: asset.url },
            });
          } else if (mediaTarget === "founder_portrait") {
            setEditing({
              ...editing,
              content: {
                ...editing.content,
                founder: {
                  founderName: editing.content.founder?.founderName || "",
                  designation: editing.content.founder?.designation || "",
                  portraitPath: asset.url,
                  message: editing.content.founder?.message || "",
                },
              },
            });
          } else if (
            mediaTarget &&
            typeof mediaTarget === "object" &&
            "cardIdx" in mediaTarget
          ) {
            const next = [...cardsList];
            next[mediaTarget.cardIdx] = {
              ...next[mediaTarget.cardIdx],
              imageUrl: asset.url,
            };
            setCardsList(next);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Move Section to Trash?"
        message={`"${confirmDelete?.title}" will be hidden and moved to Trash. You can restore it anytime from Audit Logs & Trash.`}
        confirmLabel="Move to Trash"
        danger
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && handleSoftDelete(confirmDelete)}
      />
    </div>
  );
}
