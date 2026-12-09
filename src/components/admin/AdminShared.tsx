"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  FileText,
  Film,
  Image as ImageIcon,
  Pencil,
  Search,
  Upload,
  X,
} from "lucide-react";
import {
  ROLE_DEFAULT_PERMISSIONS,
  type AdminPermission,
  type AdminRole,
  type MediaAsset,
  type MediaFolder,
} from "@/lib/cms-types";
import {
  ImageEditorModal,
  type EditorSectionContext,
} from "@/components/admin/ImageEditorModal";

export function isEditableRasterMime(mime: string): boolean {
  const m = mime.toLowerCase();
  return m.startsWith("image/") && m !== "image/svg+xml" && m !== "image/gif";
}

export interface ActiveAdminSessionUser {
  userId: string;
  email: string;
  fullName: string;
  role: AdminRole;
  permissions: AdminPermission[];
}

export function canAccess(
  user: ActiveAdminSessionUser | null,
  permission: AdminPermission
): boolean {
  if (!user) return false;
  if (user.role === "super_admin") return true;
  if (user.role === "viewer") return permission === "view_analytics";
  const perms =
    user.permissions.length > 0
      ? user.permissions
      : ROLE_DEFAULT_PERMISSIONS[user.role];
  return perms.includes(permission);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function readJsonSafe<T = Record<string, any>>(
  res: Response
): Promise<T & { ok?: boolean; message?: string }> {
  const text = await res.text();
  if (!text) {
    return {
      ok: res.ok,
      message: res.ok ? undefined : `Server returned HTTP ${res.status}.`,
    } as T & { ok?: boolean; message?: string };
  }
  try {
    return JSON.parse(text) as T & { ok?: boolean; message?: string };
  } catch {
    return {
      ok: false,
      message: `Unexpected non-JSON response (HTTP ${res.status}).`,
    } as T & { ok?: boolean; message?: string };
  }
}

export async function optimizeAndEncodeFile(
  file: File
): Promise<{
  dataUrl: string;
  mimeType: string;
  fileSize: number;
  width: number | null;
  height: number | null;
}> {
  const mime = file.type.toLowerCase();

  if (
    mime.startsWith("image/") &&
    mime !== "image/svg+xml" &&
    mime !== "image/gif"
  ) {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Could not decode image file."));
        el.src = objectUrl;
      });
      const maxW = 1600;
      const maxH = 1600;
      const scale = Math.min(1, maxW / img.width, maxH / img.height);
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable.");
      ctx.drawImage(img, 0, 0, width, height);
      const webp = canvas.toDataURL("image/webp", 0.85);
      const dataUrl = webp.startsWith("data:image/webp")
        ? webp
        : canvas.toDataURL("image/jpeg", 0.86);
      return {
        dataUrl,
        mimeType: webp.startsWith("data:image/webp")
          ? "image/webp"
          : "image/jpeg",
        fileSize: Math.round((dataUrl.length * 3) / 4),
        width,
        height,
      };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  if (file.size > 4_500_000) {
    throw new Error("File exceeds the 4.5 MB maximum upload limit.");
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });

  return {
    dataUrl,
    mimeType: mime || "application/octet-stream",
    fileSize: file.size,
    width: null,
    height: null,
  };
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      className="fixed inset-0 z-[140] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-platinum/20 bg-midnight p-6 shadow-2xl text-pure space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 rounded-xl p-2 ${
              danger
                ? "bg-red-500/15 text-red-300"
                : "bg-gold/15 text-gold"
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold">{title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-platinum/85">
              {message}
            </p>
          </div>
        </div>
        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-platinum/25 px-4 py-1.5 text-xs font-medium text-platinum hover:text-pure"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-full px-5 py-1.5 text-xs font-bold ${
              danger
                ? "bg-red-500 text-pure hover:bg-red-600"
                : "bg-gold text-space hover:opacity-90"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function MediaPickerModal({
  open,
  onClose,
  onSelect,
  acceptFilter = "all",
  defaultFolder = "images",
  sectionContext,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (asset: MediaAsset) => void;
  acceptFilter?: "all" | "image" | "video" | "document";
  defaultFolder?: MediaFolder;
  sectionContext?: EditorSectionContext;
}) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [editorTarget, setEditorTarget] = useState<{
    file?: File | null;
    asset?: MediaAsset | null;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch(
        `/api/admin/media?q=${encodeURIComponent(query)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok && data.ok) {
        setAssets(data.assets || []);
      }
    } catch {
      setErr("Could not load media library.");
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  if (!open) return null;

  const filtered = assets.filter((a) => {
    if (acceptFilter === "image") return a.mimeType.startsWith("image/");
    if (acceptFilter === "video") return a.mimeType.startsWith("video/");
    if (acceptFilter === "document") return a.mimeType === "application/pdf";
    return true;
  });

  const handleQuickUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isEditableRasterMime(file.type)) {
      setEditorTarget({ file });
      e.target.value = "";
      return;
    }
    setUploading(true);
    setErr(null);
    try {
      const encoded = await optimizeAndEncodeFile(file);
      const res = await fetch("/api/admin/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          title: file.name.replace(/\.[^.]+$/, ""),
          folder: defaultFolder,
          mimeType: encoded.mimeType,
          fileSize: encoded.fileSize,
          width: encoded.width,
          height: encoded.height,
          url: encoded.dataUrl,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        onSelect(data.asset);
        onClose();
      } else {
        setErr(data.message || "Upload failed.");
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-3xl border border-platinum/20 bg-space p-6 shadow-2xl text-pure">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-pure/10 pb-4">
          <div>
            <h3 className="font-display text-xl font-bold">
              Select from Media Library
            </h3>
            <p className="text-xs text-platinum/70">
              Pick an existing asset or upload a new file directly.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gold px-4 py-1.5 text-xs font-bold text-space hover:opacity-90">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? "Uploading..." : "Upload New"}</span>
              <input
                type="file"
                className="hidden"
                accept="image/*,video/mp4,video/webm,application/pdf"
                onChange={handleQuickUpload}
              />
            </label>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-platinum/20 p-2 text-platinum hover:text-pure"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-platinum/20 bg-midnight/50 px-3 py-2">
          <Search className="h-4 w-4 text-platinum/60" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by filename, title, or alt text..."
            className="w-full bg-transparent text-xs text-pure placeholder:text-platinum/45 focus:outline-none"
          />
        </div>

        {err && (
          <div className="mt-3 rounded-xl border border-red-400/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            {err}
          </div>
        )}

        <div className="mt-4 flex-1 overflow-y-auto grid gap-3 sm:grid-cols-3 md:grid-cols-4">
          {loading ? (
            <p className="col-span-full py-10 text-center text-xs text-platinum/70">
              Loading media assets...
            </p>
          ) : filtered.length === 0 ? (
            <p className="col-span-full py-10 text-center text-xs text-platinum/70">
              No matching media files found.
            </p>
          ) : (
            filtered.map((asset) => (
              <div
                key={asset.id}
                className="group relative flex flex-col overflow-hidden rounded-xl border border-pure/10 bg-midnight/50 text-left transition hover:border-gold"
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelect(asset);
                    onClose();
                  }}
                  className="text-left flex-1 flex flex-col"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-space flex items-center justify-center">
                    {asset.mimeType.startsWith("image/") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={asset.url}
                        alt={asset.altText || asset.title}
                        className="h-full w-full object-cover"
                      />
                    ) : asset.mimeType.startsWith("video/") ? (
                      <Film className="h-8 w-8 text-electric" />
                    ) : (
                      <FileText className="h-8 w-8 text-gold" />
                    )}
                    <span className="absolute right-2 top-2 rounded-full bg-gold/90 p-1 text-space opacity-0 transition group-hover:opacity-100">
                      <Check className="h-3 w-3" />
                    </span>
                  </div>
                  <div className="p-2.5">
                    <div className="flex items-center gap-1 text-[10px] font-mono uppercase text-gold">
                      <ImageIcon className="h-2.5 w-2.5" />
                      <span>{asset.folder}</span>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-semibold text-pure">
                      {asset.title}
                    </p>
                  </div>
                </button>
                {isEditableRasterMime(asset.mimeType) && (
                  <button
                    type="button"
                    title="Edit image in studio"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditorTarget({ asset });
                    }}
                    className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border border-pure/25 bg-space/85 px-2 py-0.5 text-[10px] font-medium text-pure opacity-0 transition group-hover:opacity-100 hover:border-electric"
                  >
                    <Pencil className="h-2.5 w-2.5" />
                    <span>Edit</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <ImageEditorModal
        open={Boolean(editorTarget)}
        sourceFile={editorTarget?.file ?? null}
        sourceAsset={editorTarget?.asset ?? null}
        defaultFolder={defaultFolder}
        sectionContext={sectionContext}
        onClose={() => setEditorTarget(null)}
        onApply={({ asset }) => {
          setEditorTarget(null);
          onSelect(asset);
          onClose();
        }}
        onToast={(t) => {
          if (t.type === "err") setErr(t.text);
        }}
      />
    </div>
  );
}
