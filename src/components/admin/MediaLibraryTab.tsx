"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Copy,
  Eye,
  FileText,
  Film,
  FolderOpen,
  Pencil,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { MediaAsset, MediaFolder } from "@/lib/cms-types";
import {
  canAccess,
  ConfirmDialog,
  isEditableRasterMime,
  optimizeAndEncodeFile,
  type ActiveAdminSessionUser,
} from "@/components/admin/AdminShared";
import { ImageEditorModal } from "@/components/admin/ImageEditorModal";

const FOLDERS: Array<{ id: "all" | MediaFolder; label: string }> = [
  { id: "all", label: "All Media" },
  { id: "images", label: "Images" },
  { id: "banners", label: "Banners" },
  { id: "roles", label: "Team & Roles" },
  { id: "icons", label: "Icons & Logos" },
  { id: "videos", label: "Videos" },
  { id: "documents", label: "PDFs & Docs" },
  { id: "seo", label: "SEO / OG" },
];

export function MediaLibraryTab({
  currentUser,
  onToast,
}: {
  currentUser: ActiveAdminSessionUser | null;
  onToast: (t: { type: "ok" | "err"; text: string }) => void;
}) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [folder, setFolder] = useState<"all" | MediaFolder>("all");
  const [uploadFolder, setUploadFolder] = useState<MediaFolder>("images");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewAsset, setPreviewAsset] = useState<MediaAsset | null>(null);
  const [replacingAsset, setReplacingAsset] = useState<MediaAsset | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<MediaAsset | null>(null);
  const [editorState, setEditorState] = useState<{
    file?: File | null;
    asset?: MediaAsset | null;
  } | null>(null);

  const canManage = canAccess(currentUser, "manage_media");
  const pageSize = 12;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/media?folder=${encodeURIComponent(
          folder
        )}&q=${encodeURIComponent(query)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok && data.ok) {
        setAssets(data.assets || []);
        setPage(1);
      }
    } catch {
      onToast({ type: "err", text: "Failed to load media assets." });
    } finally {
      setLoading(false);
    }
  }, [folder, query, onToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    replaceTarget?: MediaAsset
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isEditableRasterMime(file.type)) {
      setEditorState({ file, asset: replaceTarget ?? null });
      setReplacingAsset(null);
      e.target.value = "";
      return;
    }
    setUploading(true);
    try {
      const encoded = await optimizeAndEncodeFile(file);
      const res = await fetch("/api/admin/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: replaceTarget?.id,
          filename: file.name,
          title: replaceTarget?.title || file.name.replace(/\.[^.]+$/, ""),
          folder: replaceTarget?.folder || uploadFolder,
          mimeType: encoded.mimeType,
          fileSize: encoded.fileSize,
          width: encoded.width,
          height: encoded.height,
          url: encoded.dataUrl,
          altText: replaceTarget?.altText || file.name,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        onToast({
          type: "ok",
          text: replaceTarget
            ? `Replaced "${replaceTarget.title}".`
            : `Uploaded "${data.asset.title}".`,
        });
        setReplacingAsset(null);
        await load();
      } else {
        onToast({ type: "err", text: data.message || "Upload failed." });
      }
    } catch (err) {
      onToast({
        type: "err",
        text: err instanceof Error ? err.message : "Upload failed.",
      });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSoftDelete = async (asset: MediaAsset) => {
    const res = await fetch(`/api/admin/media/${encodeURIComponent(asset.id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      onToast({ type: "ok", text: `Moved "${asset.title}" to trash.` });
      setConfirmDelete(null);
      await load();
    } else {
      onToast({ type: "err", text: data.message || "Could not delete asset." });
    }
  };

  const totalPages = Math.max(1, Math.ceil(assets.length / pageSize));
  const paged = assets.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      {/* Header & Upload Controls */}
      <div className="glass-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-platinum/20 bg-space/70 px-3 py-2">
            <Search className="h-4 w-4 text-platinum/60" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search media files..."
              className="w-48 bg-transparent text-xs text-pure placeholder:text-platinum/45 focus:outline-none"
            />
          </div>

          <select
            aria-label="Target upload folder"
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value as MediaFolder)}
            className="rounded-xl border border-platinum/20 bg-space/85 px-3 py-2 text-xs text-pure"
          >
            {FOLDERS.filter((f) => f.id !== "all").map((f) => (
              <option key={f.id} value={f.id}>
                Folder: {f.label}
              </option>
            ))}
          </select>
        </div>

        {canManage && (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-gold px-5 py-2 text-xs font-bold uppercase tracking-wider text-space hover:opacity-90 transition">
            <Upload className="h-4 w-4" />
            <span>{uploading ? "Optimizing & Uploading..." : "Upload File"}</span>
            <input
              type="file"
              className="hidden"
              disabled={uploading}
              accept="image/*,video/mp4,video/webm,application/pdf"
              onChange={(e) => handleUpload(e)}
            />
          </label>
        )}
      </div>

      {/* Folder Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {FOLDERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFolder(f.id)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition ${
              folder === f.id
                ? "bg-electric text-pure font-semibold"
                : "border border-platinum/20 text-platinum/75 hover:border-electric/50"
            }`}
          >
            <FolderOpen className="h-3 w-3" />
            <span>{f.label}</span>
          </button>
        ))}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="glass-panel rounded-2xl p-10 text-center text-xs text-platinum">
          Loading media library...
        </div>
      ) : paged.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 text-center text-xs text-platinum">
          No media files found in this folder.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {paged.map((asset) => (
            <div
              key={asset.id}
              className="gradient-border-card flex flex-col overflow-hidden"
            >
              <div className="relative aspect-[4/3] w-full bg-space flex items-center justify-center overflow-hidden border-b border-pure/10">
                {asset.mimeType.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={asset.url}
                    alt={asset.altText || asset.title}
                    className="h-full w-full object-cover"
                  />
                ) : asset.mimeType.startsWith("video/") ? (
                  <Film className="h-10 w-10 text-electric" />
                ) : (
                  <FileText className="h-10 w-10 text-gold" />
                )}
                <span className="absolute left-2.5 top-2.5 rounded-full bg-space/80 px-2.5 py-0.5 text-[10px] font-mono uppercase text-gold border border-gold/30">
                  {asset.folder}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="truncate text-sm font-bold text-pure">
                    {asset.title}
                  </h3>
                  <p className="mt-0.5 truncate text-[11px] font-mono text-platinum/60">
                    {asset.filename}
                    {asset.fileSize > 0
                      ? ` · ${Math.round(asset.fileSize / 1024)} KB`
                      : ""}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-pure/10 pt-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      title="Preview file"
                      onClick={() => setPreviewAsset(asset)}
                      className="rounded-full border border-pure/15 p-1.5 text-platinum hover:border-electric hover:text-pure"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Copy asset URL"
                      onClick={() => {
                        navigator.clipboard?.writeText(asset.url);
                        onToast({ type: "ok", text: `Copied ${asset.url}` });
                      }}
                      className="rounded-full border border-pure/15 p-1.5 text-platinum hover:border-gold hover:text-gold"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1.5">
                      {isEditableRasterMime(asset.mimeType) && (
                        <button
                          type="button"
                          title="Edit image in studio"
                          onClick={() => setEditorState({ asset })}
                          className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-gold/10 px-2.5 py-1 text-[11px] text-gold hover:bg-gold hover:text-space transition"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                      )}
                      <label className="cursor-pointer rounded-full border border-electric/40 bg-electric/10 px-2.5 py-1 text-[11px] text-[#9bc0ff] hover:bg-electric hover:text-pure">
                        <span>{replacingAsset?.id === asset.id ? "..." : "Replace"}</span>
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*,video/mp4,video/webm,application/pdf"
                          onChange={(e) => {
                            setReplacingAsset(asset);
                            handleUpload(e, asset);
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        aria-label={`Delete ${asset.title}`}
                        onClick={() => setConfirmDelete(asset)}
                        className="rounded-full border border-red-400/30 p-1.5 text-red-300 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-full border border-platinum/20 px-3 py-1 text-xs text-platinum disabled:opacity-40"
          >
            Prev
          </button>
          <span className="text-xs text-platinum/75">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-full border border-platinum/20 px-3 py-1 text-xs text-platinum disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      {/* Preview Modal */}
      {previewAsset && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
        >
          <div className="w-full max-w-3xl rounded-3xl border border-platinum/20 bg-space p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-pure">
                  {previewAsset.title}
                </h3>
                <p className="text-xs font-mono text-platinum/65">
                  {previewAsset.url} · {previewAsset.mimeType}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewAsset(null)}
                className="rounded-full border border-platinum/20 p-2 text-platinum hover:text-pure"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-hidden rounded-2xl border border-pure/10 bg-midnight flex items-center justify-center max-h-[65vh]">
              {previewAsset.mimeType.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewAsset.url}
                  alt={previewAsset.altText || previewAsset.title}
                  className="max-h-[62vh] object-contain"
                />
              ) : previewAsset.mimeType.startsWith("video/") ? (
                <video
                  src={previewAsset.url}
                  controls
                  className="max-h-[62vh] w-full"
                />
              ) : (
                <iframe
                  src={previewAsset.url}
                  title={previewAsset.title}
                  className="h-[60vh] w-full"
                />
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Move Media to Trash?"
        message={`"${confirmDelete?.title}" will be moved to Trash and can be restored from Audit Logs & Trash.`}
        confirmLabel="Move to Trash"
        danger
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && handleSoftDelete(confirmDelete)}
      />

      <ImageEditorModal
        open={Boolean(editorState)}
        sourceFile={editorState?.file ?? null}
        sourceAsset={editorState?.asset ?? null}
        defaultFolder={editorState?.asset?.folder || uploadFolder}
        sectionContext={{ kind: "media", title: editorState?.asset?.title || "Media Asset" }}
        onClose={() => setEditorState(null)}
        onApply={async () => {
          setEditorState(null);
          await load();
        }}
        onToast={onToast}
      />
    </div>
  );
}
