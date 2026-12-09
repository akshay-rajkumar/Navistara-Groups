"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type {
  AuditLogEntry,
  MediaAsset,
  SitePage,
  SiteSection,
} from "@/lib/cms-types";
import {
  ConfirmDialog,
  readJsonSafe,
  type ActiveAdminSessionUser,
} from "@/components/admin/AdminShared";

export function SecurityLogsTab({
  currentUser,
  onToast,
}: {
  currentUser: ActiveAdminSessionUser | null;
  onToast: (t: { type: "ok" | "err"; text: string }) => void;
}) {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [deletedSections, setDeletedSections] = useState<SiteSection[]>([]);
  const [deletedPages, setDeletedPages] = useState<SitePage[]>([]);
  const [deletedMedia, setDeletedMedia] = useState<MediaAsset[]>([]);
  const [query, setQuery] = useState("");
  const [pageNum, setPageNum] = useState(1);
  const [loading, setLoading] = useState(false);
  const [permTarget, setPermTarget] = useState<{
    kind: "section" | "page" | "media";
    id: string;
    label: string;
  } | null>(null);

  const isSuperAdmin = currentUser?.role === "super_admin";
  const pageSize = 15;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [auditRes, secRes, pageRes, mediaRes] = await Promise.all([
        fetch("/api/admin/audit", { cache: "no-store" }),
        fetch("/api/admin/sections?includeDeleted=1", { cache: "no-store" }),
        fetch("/api/admin/pages?includeDeleted=1", { cache: "no-store" }),
        fetch("/api/admin/media?includeDeleted=1", { cache: "no-store" }),
      ]);

      const [auditJson, secJson, pageJson, mediaJson] = await Promise.all([
        readJsonSafe(auditRes),
        readJsonSafe(secRes),
        readJsonSafe(pageRes),
        readJsonSafe(mediaRes),
      ]);

      if (auditRes.ok && auditJson.ok) setLogs(auditJson.logs || []);
      if (secRes.ok && secJson.ok) {
        setDeletedSections(
          (secJson.sections || []).filter((s: SiteSection) => Boolean(s.deletedAt))
        );
      }
      if (pageRes.ok && pageJson.ok) {
        setDeletedPages(
          (pageJson.pages || []).filter((p: SitePage) => Boolean(p.deletedAt))
        );
      }
      if (mediaRes.ok && mediaJson.ok) {
        setDeletedMedia(
          (mediaJson.assets || []).filter((m: MediaAsset) => Boolean(m.deletedAt))
        );
      }
    } catch {
      onToast({ type: "err", text: "Failed to load audit logs & trash." });
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    load();
  }, [load]);

  const restoreItem = async (kind: "section" | "page" | "media", id: string) => {
    const url =
      kind === "section"
        ? "/api/admin/sections"
        : kind === "page"
        ? "/api/admin/pages"
        : "/api/admin/media";
    try {
      const res = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore", id }),
      });
      const data = await readJsonSafe(res);
      if (res.ok && data.ok) {
        onToast({ type: "ok", text: `Restored ${kind} successfully.` });
        await load();
      } else {
        onToast({ type: "err", text: data.message || "Restore failed." });
      }
    } catch {
      onToast({ type: "err", text: `Network error restoring ${kind}.` });
    }
  };

  const permanentDelete = async (
    kind: "section" | "page" | "media",
    id: string
  ) => {
    const base =
      kind === "section"
        ? "/api/admin/sections"
        : kind === "page"
        ? "/api/admin/pages"
        : "/api/admin/media";
    try {
      const res = await fetch(`${base}/${encodeURIComponent(id)}?permanent=1`, {
        method: "DELETE",
      });
      const data = await readJsonSafe(res);
      if (res.ok && data.ok) {
        onToast({ type: "ok", text: `Permanently deleted ${kind}.` });
        setPermTarget(null);
        await load();
      } else {
        onToast({ type: "err", text: data.message || "Permanent delete failed." });
      }
    } catch {
      onToast({ type: "err", text: `Network error deleting ${kind}.` });
    }
  };

  const filteredLogs = logs.filter(
    (l) =>
      !query.trim() ||
      l.actorEmail.toLowerCase().includes(query.toLowerCase()) ||
      l.action.toLowerCase().includes(query.toLowerCase()) ||
      l.summary.toLowerCase().includes(query.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const pagedLogs = filteredLogs.slice(
    (pageNum - 1) * pageSize,
    pageNum * pageSize
  );

  const trashCount =
    deletedSections.length + deletedPages.length + deletedMedia.length;

  return (
    <div className="space-y-6">
      {/* Soft-Deleted Trash & Restore */}
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-pure flex items-center gap-2">
            <Trash2 className="h-4 w-4 text-gold" />
            <span>Trash & Soft-Deleted Items ({trashCount})</span>
          </h2>
        </div>

        {trashCount === 0 ? (
          <p className="text-xs text-platinum/65">
            Trash is empty. Soft-deleted sections, pages, and media can be restored from here.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {deletedSections.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-xl border border-pure/10 bg-midnight/45 p-3 text-xs"
              >
                <div>
                  <span className="text-[10px] font-mono uppercase text-electric">
                    Section
                  </span>
                  <p className="font-semibold text-pure">{s.title}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => restoreItem("section", s.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 py-1 text-[11px] text-emerald-300"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Restore</span>
                  </button>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() =>
                        setPermTarget({ kind: "section", id: s.id, label: s.title })
                      }
                      className="rounded-full border border-red-400/35 px-2.5 py-1 text-[11px] text-red-300"
                    >
                      Purge
                    </button>
                  )}
                </div>
              </div>
            ))}
            {deletedPages.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-pure/10 bg-midnight/45 p-3 text-xs"
              >
                <div>
                  <span className="text-[10px] font-mono uppercase text-gold">
                    Page ({p.slug})
                  </span>
                  <p className="font-semibold text-pure">{p.title}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => restoreItem("page", p.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 py-1 text-[11px] text-emerald-300"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Restore</span>
                  </button>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() =>
                        setPermTarget({ kind: "page", id: p.id, label: p.title })
                      }
                      className="rounded-full border border-red-400/35 px-2.5 py-1 text-[11px] text-red-300"
                    >
                      Purge
                    </button>
                  )}
                </div>
              </div>
            ))}
            {deletedMedia.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-xl border border-pure/10 bg-midnight/45 p-3 text-xs"
              >
                <div>
                  <span className="text-[10px] font-mono uppercase text-platinum/70">
                    Media ({m.folder})
                  </span>
                  <p className="font-semibold text-pure">{m.title}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => restoreItem("media", m.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 py-1 text-[11px] text-emerald-300"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Restore</span>
                  </button>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() =>
                        setPermTarget({ kind: "media", id: m.id, label: m.title })
                      }
                      className="rounded-full border border-red-400/35 px-2.5 py-1 text-[11px] text-red-300"
                    >
                      Purge
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit Logs */}
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-pure flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-electric" />
            <span>Security & Admin Audit Logs ({filteredLogs.length})</span>
          </h2>
          <div className="flex items-center gap-2 rounded-xl border border-platinum/20 bg-space/70 px-3 py-1.5">
            <Search className="h-3.5 w-3.5 text-platinum/60" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPageNum(1);
              }}
              placeholder="Filter logs..."
              className="w-48 bg-transparent text-xs text-pure placeholder:text-platinum/45 focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <p className="py-6 text-center text-xs text-platinum">
            Loading audit logs...
          </p>
        ) : pagedLogs.length === 0 ? (
          <p className="py-6 text-center text-xs text-platinum/65">
            No matching audit events recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-pure/10 text-[10px] font-mono uppercase text-platinum/60">
                  <th className="py-2 pr-4">Time</th>
                  <th className="py-2 pr-4">Actor</th>
                  <th className="py-2 pr-4">Action</th>
                  <th className="py-2 pr-4">Summary</th>
                  <th className="py-2">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pure/10">
                {pagedLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-midnight/30">
                    <td className="py-2.5 pr-4 whitespace-nowrap text-platinum/70">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span className="font-medium text-pure">
                        {log.actorEmail}
                      </span>
                      <span className="ml-1.5 rounded bg-pure/10 px-1.5 py-0.5 text-[9px] uppercase text-gold">
                        {log.actorRole}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-electric">
                      {log.action}
                    </td>
                    <td className="py-2.5 pr-4 text-platinum">{log.summary}</td>
                    <td className="py-2.5 font-mono text-[11px] text-platinum/60">
                      {log.ipAddress || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-2">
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
      </div>

      <ConfirmDialog
        open={Boolean(permTarget)}
        title="Permanently Purge Item?"
        message={`"${permTarget?.label}" will be permanently deleted from the database and cannot be recovered.`}
        confirmLabel="Purge Forever"
        danger
        onCancel={() => setPermTarget(null)}
        onConfirm={() =>
          permTarget && permanentDelete(permTarget.kind, permTarget.id)
        }
      />
    </div>
  );
}
