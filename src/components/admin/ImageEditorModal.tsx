"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Crop,
  Download,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Image as ImageIcon,
  Layers,
  Lock,
  Monitor,
  Paintbrush,
  Palette,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Sliders,
  Smartphone,
  Sparkles,
  Undo2,
  Unlock,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import type { MediaAsset, MediaFolder } from "@/lib/cms-types";
import {
  ASPECT_PRESETS,
  cloneCanvas,
  createAlphaMaskFromCutout,
  exportEditedCanvas,
  extractWorkingCanvas,
  FILTER_PRESETS,
  getOrientedDimensions,
  GRADIENT_PRESETS,
  INITIAL_ADJUSTMENTS,
  INITIAL_EDITOR_STATE,
  isValidHexColor,
  loadImageElement,
  paintMaskBrush,
  renderEditedComposite,
  SOLID_PALETTE,
  type AspectPresetId,
  type CropRect,
  type ExportFormat,
  type ImageEditorState,
} from "@/lib/image-editor-engine";

export interface EditorSectionContext {
  kind: "section" | "page" | "role" | "seo" | "media";
  title?: string;
  subtitle?: string;
}

interface HistoryEntry {
  state: ImageEditorState;
  mask: HTMLCanvasElement | null;
}

interface ImageEditorModalProps {
  open: boolean;
  sourceFile?: File | null;
  sourceAsset?: MediaAsset | null;
  sourceUrl?: string | null;
  defaultFolder?: MediaFolder;
  sectionContext?: EditorSectionContext;
  onClose: () => void;
  onApply: (result: { asset: MediaAsset; mode: "new" | "replace" }) => void;
  onToast?: (t: { type: "ok" | "err"; text: string }) => void;
}

type ToolTab = "crop" | "background" | "adjust" | "export";
type DragHandle = "move" | "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

function mapOutputNormToSourceNorm(
  outX: number,
  outY: number,
  state: ImageEditorState,
  orientedW: number,
  orientedH: number,
  srcW: number,
  srcH: number
): { sx: number; sy: number } {
  // 1. Output norm -> oriented norm (undo crop)
  const ox = (state.crop.x + outX * state.crop.width) * orientedW - orientedW / 2;
  const oy = (state.crop.y + outY * state.crop.height) * orientedH - orientedH / 2;
  // 2. Undo zoom & flip
  const zx = ox / ((state.flipH ? -1 : 1) * state.zoom);
  const zy = oy / ((state.flipV ? -1 : 1) * state.zoom);
  // 3. Undo rotation
  const rad = -((state.rotate90 + state.straightenDeg) * Math.PI) / 180;
  const rx = zx * Math.cos(rad) - zy * Math.sin(rad);
  const ry = zx * Math.sin(rad) + zy * Math.cos(rad);
  return {
    sx: Math.max(0, Math.min(1, (rx + srcW / 2) / srcW)),
    sy: Math.max(0, Math.min(1, (ry + srcH / 2) / srcH)),
  };
}

export function ImageEditorModal({
  open,
  sourceFile,
  sourceAsset,
  sourceUrl,
  defaultFolder = "images",
  sectionContext,
  onClose,
  onApply,
  onToast,
}: ImageEditorModalProps) {
  const [toolTab, setToolTab] = useState<ToolTab>("crop");
  const [state, setState] = useState<ImageEditorState>(INITIAL_EDITOR_STATE);
  const [loadingSource, setLoadingSource] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Canvas & image refs
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const originalDataUrlRef = useRef<string | null>(null);
  const sourceNameRef = useRef<string>("edited-image");

  // History stack
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);

  // AI BG Removal & Manual Brush
  const [aiBusy, setAiBusy] = useState(false);
  const [aiProgressText, setAiProgressText] = useState<string>("");
  const [brushMode, setBrushMode] = useState<"none" | "erase" | "restore">("none");
  const [brushSize, setBrushSize] = useState(28);
  const [brushSoftness, setBrushSoftness] = useState(0.35);
  const [hexInput, setHexInput] = useState("#080f24");
  const isPaintingRef = useRef(false);
  const customBgUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (customBgUrlRef.current) {
        URL.revokeObjectURL(customBgUrlRef.current);
        customBgUrlRef.current = null;
      }
    };
  }, []);

  // Preview modes
  const [viewMode, setViewMode] = useState<"editor" | "compare" | "section">("editor");
  const [compareSplit, setCompareSplit] = useState(50);
  const [sectionDevice, setSectionDevice] = useState<"desktop" | "mobile">("desktop");
  const [previewDataUrl, setPreviewDataUrl] = useState<string>("");
  const [originalPreviewUrl, setOriginalPreviewUrl] = useState<string>("");

  // Export options
  const [exportFormat, setExportFormat] = useState<ExportFormat>("webp");
  const [exportQuality, setExportQuality] = useState(88);
  const [estimatedBytes, setEstimatedBytes] = useState<number>(0);
  const [backupOriginal, setBackupOriginal] = useState(true);
  const [saving, setSaving] = useState(false);

  // Dragging crop handles
  const dragRef = useRef<{
    handle: DragHandle;
    startX: number;
    startY: number;
    startCrop: CropRect;
  } | null>(null);

  const pushHistory = useCallback(
    (nextState: ImageEditorState, nextMask: HTMLCanvasElement | null) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        const entry: HistoryEntry = {
          state: structuredClone(nextState),
          mask: nextMask ? cloneCanvas(nextMask) : null,
        };
        const updated = [...sliced, entry].slice(-25);
        setHistoryIdx(updated.length - 1);
        return updated;
      });
    },
    [historyIdx]
  );

  const commitState = useCallback(
    (updater: (prev: ImageEditorState) => ImageEditorState) => {
      setState((prev) => {
        const next = updater(prev);
        pushHistory(next, maskCanvasRef.current);
        return next;
      });
    },
    [pushHistory]
  );

  // Load source image when modal opens
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let revokeUrl: string | null = null;

    async function init() {
      setLoadingSource(true);
      setLoadError(null);
      setBrushMode("none");
      setViewMode("editor");
      setToolTab("crop");
      bgImageRef.current = null;
      maskCanvasRef.current = null;

      try {
        let imgSrc = "";
        if (sourceFile) {
          sourceNameRef.current = sourceFile.name.replace(/\.[^.]+$/, "") || "image";
          imgSrc = URL.createObjectURL(sourceFile);
          revokeUrl = imgSrc;
        } else if (sourceAsset) {
          sourceNameRef.current = sourceAsset.title || sourceAsset.filename.replace(/\.[^.]+$/, "");
          imgSrc = sourceAsset.url;
        } else if (sourceUrl) {
          sourceNameRef.current = "edited-photo";
          imgSrc = sourceUrl;
        } else {
          throw new Error("No image source provided.");
        }

        const img = await loadImageElement(imgSrc);
        if (cancelled) return;

        const workCanvas = extractWorkingCanvas(img, 2200);
        sourceCanvasRef.current = workCanvas;
        originalDataUrlRef.current = workCanvas.toDataURL("image/png");
        setOriginalPreviewUrl(workCanvas.toDataURL("image/webp", 0.82));

        const initial: ImageEditorState = {
          ...INITIAL_EDITOR_STATE,
          crop: { x: 0, y: 0, width: 1, height: 1 },
          background: { ...INITIAL_EDITOR_STATE.background },
          adjustments: { ...INITIAL_ADJUSTMENTS },
        };
        setState(initial);
        setHexInput(initial.background.solidColor);
        setHistory([{ state: structuredClone(initial), mask: null }]);
        setHistoryIdx(0);
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Could not load image.");
        }
      } finally {
        if (!cancelled) setLoadingSource(false);
      }
    }

    init();
    return () => {
      cancelled = true;
      if (revokeUrl) URL.revokeObjectURL(revokeUrl);
    };
  }, [open, sourceFile, sourceAsset, sourceUrl]);

  // Render live canvas preview whenever state changes
  const renderLiveCanvas = useCallback(() => {
    const src = sourceCanvasRef.current;
    const target = previewCanvasRef.current;
    if (!src || !target) return;

    const previewState: ImageEditorState =
      toolTab === "crop"
        ? { ...state, crop: { x: 0, y: 0, width: 1, height: 1 }, resizeWidth: null, resizeHeight: null }
        : state;

    const rendered = renderEditedComposite({
      sourceCanvas: src,
      maskCanvas: maskCanvasRef.current,
      bgImageEl: bgImageRef.current,
      state: previewState,
      maxPreviewEdge: 1100,
    });

    target.width = rendered.width;
    target.height = rendered.height;
    const ctx = target.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, rendered.width, rendered.height);
      ctx.drawImage(rendered, 0, 0);
    }

    if (viewMode === "compare" || viewMode === "section") {
      const fullPreview =
        toolTab === "crop"
          ? renderEditedComposite({
              sourceCanvas: src,
              maskCanvas: maskCanvasRef.current,
              bgImageEl: bgImageRef.current,
              state,
              maxPreviewEdge: 960,
            })
          : rendered;
      setPreviewDataUrl(fullPreview.toDataURL("image/png"));
    }
  }, [state, toolTab, viewMode]);

  useEffect(() => {
    if (!open || loadingSource) return;
    const id = requestAnimationFrame(renderLiveCanvas);
    return () => cancelAnimationFrame(id);
  }, [open, loadingSource, renderLiveCanvas]);

  // Estimate output file size when on export tab
  useEffect(() => {
    if (!open || toolTab !== "export" || !sourceCanvasRef.current) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!sourceCanvasRef.current) return;
      const out = renderEditedComposite({
        sourceCanvas: sourceCanvasRef.current,
        maskCanvas: maskCanvasRef.current,
        bgImageEl: bgImageRef.current,
        state,
      });
      const exp = await exportEditedCanvas(out, exportFormat, exportQuality);
      if (!cancelled) setEstimatedBytes(exp.fileSize);
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, toolTab, state, exportFormat, exportQuality]);

  // Undo / Redo handlers
  const canUndo = historyIdx > 0;
  const canRedo = historyIdx >= 0 && historyIdx < history.length - 1;

  const handleUndo = useCallback(() => {
    if (!canUndo) return;
    const target = history[historyIdx - 1];
    setHistoryIdx(historyIdx - 1);
    setState(structuredClone(target.state));
    maskCanvasRef.current = target.mask ? cloneCanvas(target.mask) : null;
  }, [canUndo, history, historyIdx]);

  const handleRedo = useCallback(() => {
    if (!canRedo) return;
    const target = history[historyIdx + 1];
    setHistoryIdx(historyIdx + 1);
    setState(structuredClone(target.state));
    maskCanvasRef.current = target.mask ? cloneCanvas(target.mask) : null;
  }, [canRedo, history, historyIdx]);

  const handleResetAll = () => {
    maskCanvasRef.current = null;
    bgImageRef.current = null;
    setBrushMode("none");
    const reset: ImageEditorState = {
      ...INITIAL_EDITOR_STATE,
      crop: { x: 0, y: 0, width: 1, height: 1 },
      background: { ...INITIAL_EDITOR_STATE.background },
      adjustments: { ...INITIAL_ADJUSTMENTS },
    };
    setState(reset);
    pushHistory(reset, null);
  };

  // Keyboard Undo/Redo
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, handleUndo, handleRedo]);

  // AI Background Removal
  const runAiBackgroundRemoval = useCallback(
    async (nextBackground?: ImageEditorState["background"]): Promise<boolean> => {
      const src = sourceCanvasRef.current;
      if (!src || aiBusy) return false;
      setAiBusy(true);
      setAiProgressText("Loading AI segmentation model...");
      try {
        const blob = await new Promise<Blob>((resolve, reject) =>
          src.toBlob(
            (b) => (b ? resolve(b) : reject(new Error("Canvas export failed"))),
            "image/png"
          )
        );
        const { removeBackground } = await import("@imgly/background-removal");
        const cutoutBlob = await removeBackground(blob, {
          progress: (key: string, current: number, total: number) => {
            if (total > 0) {
              const pct = Math.min(100, Math.round((current / total) * 100));
              setAiProgressText(
                key.includes("fetch")
                  ? `Downloading AI model (${pct}%)...`
                  : `Segmenting subject (${pct}%)...`
              );
            }
          },
        });
        const cutoutUrl = URL.createObjectURL(cutoutBlob);
        try {
          const cutoutImg = await loadImageElement(cutoutUrl);
          const mask = createAlphaMaskFromCutout(cutoutImg, src.width, src.height);
          maskCanvasRef.current = mask;
          const nextState: ImageEditorState = {
            ...state,
            bgRemoved: true,
            background: nextBackground ?? {
              ...state.background,
              mode:
                state.background.mode === "none"
                  ? "transparent"
                  : state.background.mode,
            },
          };
          setState(nextState);
          pushHistory(nextState, mask);
          if (!nextBackground || nextBackground.mode === "transparent") {
            setExportFormat("png");
          }
          return true;
        } finally {
          URL.revokeObjectURL(cutoutUrl);
        }
      } catch (err) {
        onToast?.({
          type: "err",
          text:
            err instanceof Error
              ? `AI background removal failed: ${err.message}`
              : "AI background removal failed.",
        });
        return false;
      } finally {
        setAiBusy(false);
        setAiProgressText("");
      }
    },
    [aiBusy, state, pushHistory, onToast]
  );

  // Helper: ensure transparent subject first before applying replacement background
  const applyBackgroundReplacement = async (
    patch: Partial<ImageEditorState["background"]>
  ) => {
    const nextBg = { ...state.background, ...patch };
    if (!state.bgRemoved && nextBg.mode !== "none") {
      await runAiBackgroundRemoval(nextBg);
      return;
    }
    commitState((prev) => ({
      ...prev,
      background: { ...prev.background, ...patch },
    }));
  };

  // Custom Background Image upload
  const handleCustomBgUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customBgUrlRef.current) {
      URL.revokeObjectURL(customBgUrlRef.current);
    }
    const objUrl = URL.createObjectURL(file);
    customBgUrlRef.current = objUrl;
    try {
      const img = await loadImageElement(objUrl);
      bgImageRef.current = img;
      await applyBackgroundReplacement({ mode: "image", imageUrl: objUrl });
    } catch {
      onToast?.({ type: "err", text: "Could not load background image." });
    } finally {
      e.target.value = "";
    }
  };

  // Crop aspect ratio application
  const getRatioValue = useCallback(
    (preset: AspectPresetId): number | null => {
      if (preset === "free") return null;
      if (preset === "original") {
        const src = sourceCanvasRef.current;
        if (!src) return null;
        const oriented = getOrientedDimensions(src.width, src.height, state.rotate90);
        return oriented.width / Math.max(1, oriented.height);
      }
      return ASPECT_PRESETS.find((p) => p.id === preset)?.ratio ?? null;
    },
    [state.rotate90]
  );

  const selectAspectPreset = (preset: AspectPresetId) => {
    const ratio = getRatioValue(preset);
    const src = sourceCanvasRef.current;
    if (!src || !ratio) {
      commitState((prev) => ({ ...prev, aspectPreset: preset }));
      return;
    }
    const oriented = getOrientedDimensions(src.width, src.height, state.rotate90);
    const imgRatio = oriented.width / oriented.height;
    let w = 0.9;
    let h = (w * imgRatio) / ratio;
    if (h > 0.9) {
      h = 0.9;
      w = (h * ratio) / imgRatio;
    }
    commitState((prev) => ({
      ...prev,
      aspectPreset: preset,
      crop: {
        x: (1 - w) / 2,
        y: (1 - h) / 2,
        width: w,
        height: h,
      },
    }));
  };

  // Interactive crop handle dragging
  const onCropPointerDown = (
    e: React.PointerEvent,
    handle: DragHandle
  ) => {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...state.crop },
    };
  };

  const onCropPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    const box = previewCanvasRef.current?.getBoundingClientRect();
    if (!drag || !box || box.width === 0 || box.height === 0) return;

    const dx = (e.clientX - drag.startX) / box.width;
    const dy = (e.clientY - drag.startY) / box.height;
    const s = drag.startCrop;
    const minSize = 0.08;
    const next = { ...s };

    if (drag.handle === "move") {
      next.x = Math.max(0, Math.min(1 - s.width, s.x + dx));
      next.y = Math.max(0, Math.min(1 - s.height, s.y + dy));
    } else {
      if (drag.handle.includes("w")) {
        const nx = Math.max(0, Math.min(s.x + s.width - minSize, s.x + dx));
        next.width = s.x + s.width - nx;
        next.x = nx;
      }
      if (drag.handle.includes("e")) {
        next.width = Math.max(minSize, Math.min(1 - s.x, s.width + dx));
      }
      if (drag.handle.includes("n")) {
        const ny = Math.max(0, Math.min(s.y + s.height - minSize, s.y + dy));
        next.height = s.y + s.height - ny;
        next.y = ny;
      }
      if (drag.handle.includes("s")) {
        next.height = Math.max(minSize, Math.min(1 - s.y, s.height + dy));
      }

      const ratio = getRatioValue(state.aspectPreset);
      if (ratio && sourceCanvasRef.current) {
        const oriented = getOrientedDimensions(
          sourceCanvasRef.current.width,
          sourceCanvasRef.current.height,
          state.rotate90
        );
        const imgRatio = oriented.width / oriented.height;
        const targetH = Math.min(1 - next.y, (next.width * imgRatio) / ratio);
        next.height = Math.max(minSize, targetH);
        next.width = Math.min(1 - next.x, (next.height * ratio) / imgRatio);
      }
    }

    setState((prev) => ({ ...prev, crop: next }));
  };

  const onCropPointerUp = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    pushHistory(state, maskCanvasRef.current);
  };

  // Interactive Refine Brush painting on stage
  const paintAtPointer = (e: React.PointerEvent) => {
    if (brushMode === "none" || !sourceCanvasRef.current || !previewCanvasRef.current) {
      return;
    }
    const rect = previewCanvasRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const outX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const outY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const src = sourceCanvasRef.current;

    if (!maskCanvasRef.current) {
      const fullMask = document.createElement("canvas");
      fullMask.width = src.width;
      fullMask.height = src.height;
      const fctx = fullMask.getContext("2d");
      if (fctx) {
        fctx.fillStyle = "#ffffff";
        fctx.fillRect(0, 0, src.width, src.height);
      }
      maskCanvasRef.current = fullMask;
      setState((prev) => ({ ...prev, bgRemoved: true }));
    }

    const oriented = getOrientedDimensions(src.width, src.height, state.rotate90);
    const activeState: ImageEditorState =
      toolTab === "crop"
        ? { ...state, crop: { x: 0, y: 0, width: 1, height: 1 } }
        : state;
    const { sx, sy } = mapOutputNormToSourceNorm(
      outX,
      outY,
      activeState,
      oriented.width,
      oriented.height,
      src.width,
      src.height
    );
    const radiusSrcPx = (brushSize / rect.width) * src.width;
    paintMaskBrush(
      maskCanvasRef.current,
      sx,
      sy,
      radiusSrcPx,
      brushSoftness,
      brushMode
    );
    renderLiveCanvas();
  };

  const orientedDims = useMemo(() => {
    const src = sourceCanvasRef.current;
    if (!src) return { width: 1200, height: 800 };
    return getOrientedDimensions(src.width, src.height, state.rotate90);
  }, [state.rotate90, loadingSource]); // eslint-disable-line react-hooks/exhaustive-deps

  const cropPixelDims = useMemo(() => {
    return {
      width: Math.max(1, Math.round(state.crop.width * orientedDims.width)),
      height: Math.max(1, Math.round(state.crop.height * orientedDims.height)),
    };
  }, [state.crop, orientedDims]);

  const finalOutDims = {
    width: state.resizeWidth || cropPixelDims.width,
    height: state.resizeHeight || cropPixelDims.height,
  };

  // Export & Save actions
  const renderFinalExport = async () => {
    if (!sourceCanvasRef.current) throw new Error("No image loaded.");
    const canvas = renderEditedComposite({
      sourceCanvas: sourceCanvasRef.current,
      maskCanvas: maskCanvasRef.current,
      bgImageEl: bgImageRef.current,
      state,
    });
    const exp = await exportEditedCanvas(canvas, exportFormat, exportQuality);
    return { canvas, ...exp };
  };

  const handleDownload = async () => {
    try {
      const { dataUrl, mimeType } = await renderFinalExport();
      const ext =
        mimeType === "image/png"
          ? "png"
          : mimeType === "image/jpeg"
          ? "jpg"
          : "webp";
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `${sourceNameRef.current}-edited.${ext}`;
      a.click();
    } catch (err) {
      onToast?.({
        type: "err",
        text: err instanceof Error ? err.message : "Download failed.",
      });
    }
  };

  const handleSaveAndApply = async (mode: "new" | "replace") => {
    if (saving) return;
    setSaving(true);
    try {
      const { canvas, dataUrl, mimeType, fileSize } = await renderFinalExport();
      const ext =
        mimeType === "image/png"
          ? "png"
          : mimeType === "image/jpeg"
          ? "jpg"
          : "webp";

      // Maintain original image backup before overwriting or saving edited new upload
      let backupSaved = false;
      if (backupOriginal) {
        if (mode === "replace" && sourceAsset && originalDataUrlRef.current) {
          const bRes = await fetch("/api/admin/media", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              filename: `backup-${sourceAsset.filename}`,
              title: `${sourceAsset.title} (Original Backup)`,
              folder: sourceAsset.folder,
              mimeType: "image/png",
              fileSize: Math.round((originalDataUrlRef.current.length * 3) / 4),
              width: sourceCanvasRef.current?.width ?? null,
              height: sourceCanvasRef.current?.height ?? null,
              url: originalDataUrlRef.current,
              altText: `Original backup of ${sourceAsset.title}`,
            }),
          }).catch(() => null);
          backupSaved = Boolean(bRes?.ok);
        } else if (
          mode === "new" &&
          sourceFile &&
          historyIdx > 0 &&
          originalDataUrlRef.current
        ) {
          const bRes = await fetch("/api/admin/media", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              filename: `original-${sourceFile.name}`,
              title: `${sourceNameRef.current} (Original Backup)`,
              folder: defaultFolder,
              mimeType: "image/png",
              fileSize: Math.round((originalDataUrlRef.current.length * 3) / 4),
              width: sourceCanvasRef.current?.width ?? null,
              height: sourceCanvasRef.current?.height ?? null,
              url: originalDataUrlRef.current,
              altText: `Original backup of ${sourceNameRef.current}`,
            }),
          }).catch(() => null);
          backupSaved = Boolean(bRes?.ok);
        }
      }

      const targetTitle =
        mode === "replace" && sourceAsset
          ? sourceAsset.title
          : sourceAsset
          ? `${sourceAsset.title} (Edited)`
          : sourceNameRef.current;

      const res = await fetch("/api/admin/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: mode === "replace" && sourceAsset ? sourceAsset.id : undefined,
          filename: `${sourceNameRef.current}.${ext}`,
          title: targetTitle,
          folder: sourceAsset?.folder || defaultFolder,
          mimeType,
          fileSize,
          width: canvas.width,
          height: canvas.height,
          url: dataUrl,
          altText: sourceAsset?.altText || targetTitle,
        }),
      });
      const rawText = await res.text();
      let data: { ok?: boolean; message?: string; asset?: MediaAsset } = {};
      try {
        data = JSON.parse(rawText) as typeof data;
      } catch {
        data = {};
      }
      if (!res.ok || !data.ok || !data.asset) {
        throw new Error(
          data.message || `Failed to save edited image (HTTP ${res.status}).`
        );
      }

      onToast?.({
        type: "ok",
        text:
          mode === "replace"
            ? backupSaved
              ? `Replaced "${targetTitle}" (original backed up).`
              : `Replaced "${targetTitle}".`
            : `Saved "${data.asset.title}" and applied.`,
      });
      onApply({ asset: data.asset, mode });
      onClose();
    } catch (err) {
      onToast?.({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save image.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  const isBrushActive = toolTab === "background" && brushMode !== "none";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Advanced Image Studio"
      className="fixed inset-0 z-[150] flex flex-col bg-[#050508]/95 text-pure backdrop-blur-md"
    >
      {/* Studio Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-pure/10 bg-midnight/70 px-4 py-3 md:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gold/15 text-gold border border-gold/30">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm md:text-base font-bold text-pure">
              Advanced Image Studio
            </h2>
            <p className="text-[11px] text-platinum/70">
              {finalOutDims.width} × {finalOutDims.height}px ·{" "}
              {state.bgRemoved ? "AI Cutout Active" : "Full Frame"}
            </p>
          </div>
        </div>

        {/* Center Undo / Redo / View Modes */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            className="inline-flex items-center gap-1 rounded-full border border-pure/15 px-3 py-1.5 text-xs text-platinum hover:border-electric hover:text-pure disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={handleRedo}
            title="Redo (Ctrl+Y)"
            className="inline-flex items-center gap-1 rounded-full border border-pure/15 px-3 py-1.5 text-xs text-platinum hover:border-electric hover:text-pure disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Redo</span>
          </button>
          <button
            type="button"
            onClick={handleResetAll}
            className="inline-flex items-center gap-1 rounded-full border border-pure/15 px-3 py-1.5 text-xs text-platinum hover:border-gold hover:text-gold"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <div className="h-5 w-px bg-pure/10 mx-1" />

          <button
            type="button"
            onClick={() =>
              setViewMode((v) => (v === "compare" ? "editor" : "compare"))
            }
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              viewMode === "compare"
                ? "bg-electric text-pure"
                : "border border-pure/15 text-platinum hover:text-pure"
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Compare</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setViewMode((v) => (v === "section" ? "editor" : "section"))
            }
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              viewMode === "section"
                ? "bg-gold text-space font-semibold"
                : "border border-pure/15 text-platinum hover:text-pure"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Section Preview</span>
          </button>
        </div>

        {/* Close & Primary Apply */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            disabled={loadingSource || saving}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-platinum/25 px-3.5 py-1.5 text-xs font-medium text-platinum hover:border-electric hover:text-pure disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download</span>
          </button>

          <button
            type="button"
            disabled={loadingSource || saving}
            onClick={() => handleSaveAndApply("new")}
            className="inline-flex items-center gap-1.5 rounded-full bg-gold px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-space hover:opacity-90 disabled:opacity-40"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{saving ? "Saving..." : "Save & Apply"}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close image editor"
            className="rounded-full border border-pure/20 p-2 text-platinum hover:text-pure"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
        {/* Center Canvas Stage */}
        <div
          ref={stageBoxRef}
          className="relative flex-1 min-h-[300px] overflow-auto flex items-center justify-center p-4 md:p-8"
          style={{
            backgroundImage:
              "linear-gradient(45deg, #10172a 25%, transparent 25%), linear-gradient(-45deg, #10172a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #10172a 75%), linear-gradient(-45deg, transparent 75%, #10172a 75%)",
            backgroundSize: "20px 20px",
            backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0",
            backgroundColor: "#090d1a",
          }}
        >
          {loadingSource ? (
            <div className="rounded-2xl border border-pure/15 bg-space/90 px-6 py-4 text-xs text-platinum">
              Decoding image into studio workspace...
            </div>
          ) : loadError ? (
            <div className="rounded-2xl border border-red-400/40 bg-red-500/15 px-6 py-4 text-xs text-red-200">
              {loadError}
            </div>
          ) : viewMode === "compare" ? (
            <div className="flex flex-col items-center gap-4 w-full max-w-3xl">
              <div className="relative overflow-hidden rounded-2xl border border-pure/20 bg-space shadow-2xl max-h-[65vh]">
                {/* Edited Base */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewDataUrl || originalPreviewUrl}
                  alt="Edited preview"
                  className="max-h-[65vh] w-auto object-contain block"
                />
                {/* Original clipped overlay */}
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ width: `${compareSplit}%` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={originalPreviewUrl}
                    alt="Original preview"
                    className="max-h-[65vh] w-auto max-w-none object-contain block"
                  />
                </div>
                <div
                  className="absolute inset-y-0 w-0.5 bg-gold shadow-[0_0_10px_#d4af37]"
                  style={{ left: `${compareSplit}%` }}
                />
                <span className="absolute left-3 top-3 rounded-full bg-space/85 px-2.5 py-0.5 text-[10px] font-bold uppercase text-platinum border border-pure/20">
                  Original
                </span>
                <span className="absolute right-3 top-3 rounded-full bg-gold/90 px-2.5 py-0.5 text-[10px] font-bold uppercase text-space">
                  Edited
                </span>
              </div>
              <div className="flex items-center gap-3 w-full max-w-md rounded-full bg-space/90 px-4 py-2 border border-pure/15">
                <span className="text-[11px] text-platinum">Original</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={compareSplit}
                  onChange={(e) => setCompareSplit(Number(e.target.value))}
                  className="flex-1 accent-gold"
                />
                <span className="text-[11px] text-gold">Edited</span>
              </div>
            </div>
          ) : viewMode === "section" ? (
            <div className="flex flex-col items-center gap-4 w-full max-w-4xl">
              <div className="flex items-center gap-2 rounded-full border border-pure/15 bg-space/90 p-1">
                <button
                  type="button"
                  onClick={() => setSectionDevice("desktop")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs ${
                    sectionDevice === "desktop"
                      ? "bg-electric text-pure font-semibold"
                      : "text-platinum"
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>Desktop Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSectionDevice("mobile")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs ${
                    sectionDevice === "mobile"
                      ? "bg-electric text-pure font-semibold"
                      : "text-platinum"
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>Mobile Preview (390px)</span>
                </button>
              </div>

              <div
                className={`rounded-3xl border border-pure/15 bg-space p-6 shadow-2xl transition-all ${
                  sectionDevice === "mobile" ? "w-[360px]" : "w-full max-w-2xl"
                }`}
              >
                {sectionContext?.kind === "role" ? (
                  <div className="mx-auto max-w-[280px] overflow-hidden rounded-3xl border border-gold/30 bg-midnight/70">
                    <div className="aspect-[3/4] w-full overflow-hidden bg-space">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewDataUrl || originalPreviewUrl}
                        alt="Role preview"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    <div className="p-4">
                      <p className="font-display text-base font-bold text-pure">
                        {sectionContext.title || "Leadership Role"}
                      </p>
                      <p className="text-xs text-gold">
                        {sectionContext.subtitle || "Navistara Groups"}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="overflow-hidden rounded-2xl border border-pure/10 bg-midnight">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewDataUrl || originalPreviewUrl}
                        alt="Website section preview"
                        className="max-h-[360px] w-full object-contain"
                      />
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-gold">
                        {sectionContext?.kind === "seo"
                          ? "SEO / Social Share Card"
                          : "Live Website Section"}
                      </p>
                      <h3 className="mt-1 font-display text-xl font-bold text-pure">
                        {sectionContext?.title || "Navistara Groups Showcase"}
                      </h3>
                      <p className="mt-1 text-xs text-platinum/75">
                        {sectionContext?.subtitle ||
                          "Previewing exact edited asset inside live site styling."}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="relative inline-block max-h-[70vh] max-w-full select-none shadow-2xl">
              <canvas
                ref={previewCanvasRef}
                onPointerDown={(e) => {
                  if (isBrushActive) {
                    isPaintingRef.current = true;
                    paintAtPointer(e);
                  }
                }}
                onPointerMove={(e) => {
                  if (isBrushActive && isPaintingRef.current) {
                    paintAtPointer(e);
                  }
                }}
                onPointerUp={() => {
                  if (isPaintingRef.current) {
                    isPaintingRef.current = false;
                    pushHistory(state, maskCanvasRef.current);
                  }
                }}
                onPointerLeave={() => {
                  if (isPaintingRef.current) {
                    isPaintingRef.current = false;
                    pushHistory(state, maskCanvasRef.current);
                  }
                }}
                className={`max-h-[70vh] max-w-full rounded-lg border border-pure/15 block ${
                  isBrushActive ? "cursor-crosshair" : ""
                }`}
              />

              {/* Interactive Crop Box Overlay */}
              {toolTab === "crop" && (
                <div
                  className="absolute inset-0"
                  onPointerMove={onCropPointerMove}
                  onPointerUp={onCropPointerUp}
                >
                  {/* Dimmed backdrop via huge box-shadow on crop box */}
                  <div
                    onPointerDown={(e) => onCropPointerDown(e, "move")}
                    style={{
                      left: `${state.crop.x * 100}%`,
                      top: `${state.crop.y * 100}%`,
                      width: `${state.crop.width * 100}%`,
                      height: `${state.crop.height * 100}%`,
                      boxShadow: "0 0 0 9999px rgba(5, 5, 8, 0.62)",
                    }}
                    className="absolute cursor-move border-2 border-gold"
                  >
                    {/* Rule of thirds grid */}
                    <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                      {Array.from({ length: 9 }).map((_, idx) => (
                        <div key={idx} className="border border-pure/20" />
                      ))}
                    </div>

                    {/* 8 Drag Handles */}
                    {(
                      [
                        { h: "nw", cls: "-left-1.5 -top-1.5 cursor-nw-resize" },
                        { h: "n", cls: "left-1/2 -translate-x-1/2 -top-1.5 cursor-n-resize" },
                        { h: "ne", cls: "-right-1.5 -top-1.5 cursor-ne-resize" },
                        { h: "e", cls: "-right-1.5 top-1/2 -translate-y-1/2 cursor-e-resize" },
                        { h: "se", cls: "-right-1.5 -bottom-1.5 cursor-se-resize" },
                        { h: "s", cls: "left-1/2 -translate-x-1/2 -bottom-1.5 cursor-s-resize" },
                        { h: "sw", cls: "-left-1.5 -bottom-1.5 cursor-sw-resize" },
                        { h: "w", cls: "-left-1.5 top-1/2 -translate-y-1/2 cursor-w-resize" },
                      ] as const
                    ).map(({ h, cls }) => (
                      <div
                        key={h}
                        onPointerDown={(e) => onCropPointerDown(e, h)}
                        className={`absolute h-3.5 w-3.5 rounded-full border border-space bg-gold shadow ${cls}`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {aiBusy && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-space/80 backdrop-blur-sm gap-3">
              <div className="h-10 w-10 animate-spin rounded-full border-2 border-gold border-t-transparent" />
              <p className="text-xs font-medium text-gold">{aiProgressText}</p>
            </div>
          )}
        </div>

        {/* Right Studio Sidebar */}
        <aside className="w-full lg:w-[370px] shrink-0 border-t lg:border-t-0 lg:border-l border-pure/10 bg-midnight/85 flex flex-col max-h-[48vh] lg:max-h-none">
          {/* Studio Tool Tabs */}
          <div className="grid grid-cols-4 border-b border-pure/10 bg-space/60 p-1.5 gap-1">
            {(
              [
                { id: "crop", label: "Crop", icon: Crop },
                { id: "background", label: "AI BG", icon: Wand2 },
                { id: "adjust", label: "Adjust", icon: Sliders },
                { id: "export", label: "Save", icon: Save },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = toolTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setToolTab(t.id);
                    if (viewMode !== "editor") setViewMode("editor");
                    if (t.id !== "background") setBrushMode("none");
                  }}
                  className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-medium transition ${
                    active
                      ? "bg-electric text-pure shadow"
                      : "text-platinum/75 hover:text-pure hover:bg-pure/5"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Scrollable Tool Controls */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
            {toolTab === "crop" && (
              <>
                <div>
                  <span className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-gold">
                    Aspect Ratio Presets
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ASPECT_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => selectAspectPreset(p.id)}
                        className={`rounded-xl border px-3 py-2 text-left transition ${
                          state.aspectPreset === p.id
                            ? "border-gold bg-gold/15 text-gold font-semibold"
                            : "border-pure/10 bg-space/50 text-platinum hover:border-pure/25"
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-gold">
                    Rotate & Flip
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        commitState((p) => ({
                          ...p,
                          rotate90: (((p.rotate90 - 90 + 360) % 360) as 0 | 90 | 180 | 270),
                        }))
                      }
                      className="flex flex-col items-center gap-1 rounded-xl border border-pure/15 bg-space/60 py-2 text-platinum hover:border-electric hover:text-pure"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span className="text-[10px]">-90°</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        commitState((p) => ({
                          ...p,
                          rotate90: (((p.rotate90 + 90) % 360) as 0 | 90 | 180 | 270),
                        }))
                      }
                      className="flex flex-col items-center gap-1 rounded-xl border border-pure/15 bg-space/60 py-2 text-platinum hover:border-electric hover:text-pure"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                      <span className="text-[10px]">+90°</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        commitState((p) => ({ ...p, flipH: !p.flipH }))
                      }
                      className={`flex flex-col items-center gap-1 rounded-xl border py-2 ${
                        state.flipH
                          ? "border-gold bg-gold/15 text-gold"
                          : "border-pure/15 bg-space/60 text-platinum"
                      }`}
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5" />
                      <span className="text-[10px]">Flip H</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        commitState((p) => ({ ...p, flipV: !p.flipV }))
                      }
                      className={`flex flex-col items-center gap-1 rounded-xl border py-2 ${
                        state.flipV
                          ? "border-gold bg-gold/15 text-gold"
                          : "border-pure/15 bg-space/60 text-platinum"
                      }`}
                    >
                      <FlipVertical2 className="h-3.5 w-3.5" />
                      <span className="text-[10px]">Flip V</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="mb-1 flex justify-between text-platinum">
                      <span>Zoom</span>
                      <span className="font-mono text-gold">
                        {state.zoom.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={3}
                      step={0.05}
                      value={state.zoom}
                      onChange={(e) =>
                        setState((p) => ({ ...p, zoom: Number(e.target.value) }))
                      }
                      onMouseUp={() => pushHistory(state, maskCanvasRef.current)}
                      className="w-full accent-electric"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-platinum">
                      <span>Straighten Angle</span>
                      <span className="font-mono text-gold">
                        {state.straightenDeg}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-45}
                      max={45}
                      step={1}
                      value={state.straightenDeg}
                      onChange={(e) =>
                        setState((p) => ({
                          ...p,
                          straightenDeg: Number(e.target.value),
                        }))
                      }
                      onMouseUp={() => pushHistory(state, maskCanvasRef.current)}
                      className="w-full accent-electric"
                    />
                  </div>
                </div>

                {/* Custom Crop Dimensions & Output Resize */}
                <div className="space-y-3 rounded-2xl border border-pure/10 bg-space/50 p-3">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-gold">
                    Custom Crop & Resize (px)
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[10px] text-platinum/70">
                        Crop Width
                      </label>
                      <input
                        type="number"
                        min={20}
                        max={orientedDims.width}
                        value={cropPixelDims.width}
                        onChange={(e) => {
                          const wPx = Math.max(
                            20,
                            Math.min(orientedDims.width, Number(e.target.value) || 20)
                          );
                          const nw = wPx / orientedDims.width;
                          setState((p) => ({
                            ...p,
                            aspectPreset: "free",
                            crop: {
                              ...p.crop,
                              width: nw,
                              x: Math.min(p.crop.x, 1 - nw),
                            },
                          }));
                        }}
                        className="w-full rounded-lg border border-pure/15 bg-midnight px-2.5 py-1.5 text-xs text-pure"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] text-platinum/70">
                        Crop Height
                      </label>
                      <input
                        type="number"
                        min={20}
                        max={orientedDims.height}
                        value={cropPixelDims.height}
                        onChange={(e) => {
                          const hPx = Math.max(
                            20,
                            Math.min(orientedDims.height, Number(e.target.value) || 20)
                          );
                          const nh = hPx / orientedDims.height;
                          setState((p) => ({
                            ...p,
                            aspectPreset: "free",
                            crop: {
                              ...p.crop,
                              height: nh,
                              y: Math.min(p.crop.y, 1 - nh),
                            },
                          }));
                        }}
                        className="w-full rounded-lg border border-pure/15 bg-midnight px-2.5 py-1.5 text-xs text-pure"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-platinum">
                      Output Resize
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setState((p) => ({
                          ...p,
                          lockResizeAspect: !p.lockResizeAspect,
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[10px] text-gold"
                    >
                      {state.lockResizeAspect ? (
                        <Lock className="h-3 w-3" />
                      ) : (
                        <Unlock className="h-3 w-3" />
                      )}
                      <span>
                        {state.lockResizeAspect ? "Aspect Locked" : "Unlocked"}
                      </span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={16}
                      max={4096}
                      placeholder={String(cropPixelDims.width)}
                      value={state.resizeWidth ?? ""}
                      onChange={(e) => {
                        const val = e.target.value ? Number(e.target.value) : null;
                        setState((p) => {
                          if (!val) return { ...p, resizeWidth: null };
                          const ratio = cropPixelDims.width / Math.max(1, cropPixelDims.height);
                          return {
                            ...p,
                            resizeWidth: val,
                            resizeHeight: p.lockResizeAspect
                              ? Math.max(1, Math.round(val / ratio))
                              : p.resizeHeight,
                          };
                        });
                      }}
                      className="w-full rounded-lg border border-pure/15 bg-midnight px-2.5 py-1.5 text-xs text-pure placeholder:text-platinum/40"
                    />
                    <input
                      type="number"
                      min={16}
                      max={4096}
                      placeholder={String(cropPixelDims.height)}
                      value={state.resizeHeight ?? ""}
                      onChange={(e) => {
                        const val = e.target.value ? Number(e.target.value) : null;
                        setState((p) => {
                          if (!val) return { ...p, resizeHeight: null };
                          const ratio = cropPixelDims.width / Math.max(1, cropPixelDims.height);
                          return {
                            ...p,
                            resizeHeight: val,
                            resizeWidth: p.lockResizeAspect
                              ? Math.max(1, Math.round(val * ratio))
                              : p.resizeWidth,
                          };
                        });
                      }}
                      className="w-full rounded-lg border border-pure/15 bg-midnight px-2.5 py-1.5 text-xs text-pure placeholder:text-platinum/40"
                    />
                  </div>
                </div>
              </>
            )}

            {toolTab === "background" && (
              <>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => runAiBackgroundRemoval()}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#397bff] to-[#6366f1] py-3 text-xs font-bold uppercase tracking-wider text-pure shadow-lg hover:opacity-95 disabled:opacity-50"
                  >
                    <Wand2 className="h-4 w-4" />
                    <span>
                      {state.bgRemoved
                        ? "Re-Run AI Background Removal"
                        : "AI Remove Background"}
                    </span>
                  </button>
                  <p className="text-[11px] text-platinum/70 leading-relaxed">
                    Uses neural subject segmentation to preserve hair and fine edges cleanly. Selecting any background below automatically creates a transparent subject cutout first.
                  </p>
                </div>

                {/* Manual Erase & Restore Brushes */}
                <div className="rounded-2xl border border-pure/10 bg-space/50 p-3 space-y-3">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-gold">
                    Manual Refine Brushes
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBrushMode("none")}
                      className={`rounded-xl border py-2 text-[11px] ${
                        brushMode === "none"
                          ? "border-pure/40 bg-pure/15 text-pure font-semibold"
                          : "border-pure/10 text-platinum"
                      }`}
                    >
                      Off
                    </button>
                    <button
                      type="button"
                      onClick={() => setBrushMode("erase")}
                      className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-[11px] ${
                        brushMode === "erase"
                          ? "border-red-400 bg-red-500/20 text-red-200 font-semibold"
                          : "border-pure/10 text-platinum"
                      }`}
                    >
                      <Eraser className="h-3 w-3" />
                      <span>Erase</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBrushMode("restore")}
                      className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-[11px] ${
                        brushMode === "restore"
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-200 font-semibold"
                          : "border-pure/10 text-platinum"
                      }`}
                    >
                      <Paintbrush className="h-3 w-3" />
                      <span>Restore</span>
                    </button>
                  </div>

                  {brushMode !== "none" && (
                    <div className="space-y-2 pt-1">
                      <div>
                        <div className="mb-1 flex justify-between text-[11px] text-platinum">
                          <span>Brush Size</span>
                          <span>{brushSize}px</span>
                        </div>
                        <input
                          type="range"
                          min={6}
                          max={90}
                          value={brushSize}
                          onChange={(e) => setBrushSize(Number(e.target.value))}
                          className="w-full accent-gold"
                        />
                      </div>
                      <div>
                        <div className="mb-1 flex justify-between text-[11px] text-platinum">
                          <span>Edge Softness</span>
                          <span>{Math.round(brushSoftness * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={0.9}
                          step={0.05}
                          value={brushSoftness}
                          onChange={(e) => setBrushSoftness(Number(e.target.value))}
                          className="w-full accent-gold"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Background Replacement */}
                <div className="space-y-3 rounded-2xl border border-pure/10 bg-space/50 p-3">
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold">
                    <Palette className="h-3.5 w-3.5" />
                    <span>Replace Background</span>
                  </span>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setExportFormat("png");
                        applyBackgroundReplacement({ mode: "transparent" });
                      }}
                      className={`rounded-xl border py-2 text-[11px] ${
                        state.bgRemoved && state.background.mode === "transparent"
                          ? "border-gold bg-gold/15 text-gold font-semibold"
                          : "border-pure/15 text-platinum"
                      }`}
                    >
                      Transparent (PNG)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyBackgroundReplacement({ mode: "auto" })}
                      className={`rounded-xl border py-2 text-[11px] ${
                        state.background.mode === "auto"
                          ? "border-electric bg-electric/20 text-pure font-semibold"
                          : "border-pure/15 text-platinum"
                      }`}
                    >
                      Auto Smart Studio
                    </button>
                  </div>

                  {/* Solid Color + Picker + Custom HEX */}
                  <div className="space-y-2 pt-1">
                    <span className="block text-[11px] text-platinum">
                      Solid Color / Custom HEX
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        aria-label="Background color picker"
                        value={
                          isValidHexColor(hexInput)
                            ? hexInput
                            : state.background.solidColor
                        }
                        onChange={(e) => {
                          setHexInput(e.target.value);
                          applyBackgroundReplacement({
                            mode: "solid",
                            solidColor: e.target.value,
                          });
                        }}
                        className="h-9 w-11 cursor-pointer rounded-lg border border-pure/20 bg-transparent"
                      />
                      <input
                        type="text"
                        value={hexInput}
                        onChange={(e) => {
                          const v = e.target.value;
                          setHexInput(v);
                          if (isValidHexColor(v)) {
                            applyBackgroundReplacement({
                              mode: "solid",
                              solidColor: v,
                            });
                          }
                        }}
                        placeholder="#080F24"
                        className="flex-1 rounded-lg border border-pure/15 bg-midnight px-3 py-1.5 font-mono text-xs text-pure"
                      />
                    </div>
                    <div className="grid grid-cols-6 gap-1.5 pt-1">
                      {SOLID_PALETTE.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          title={hex}
                          onClick={() => {
                            setHexInput(hex);
                            applyBackgroundReplacement({
                              mode: "solid",
                              solidColor: hex,
                            });
                          }}
                          style={{ backgroundColor: hex }}
                          className={`h-7 rounded-lg border transition ${
                            state.background.mode === "solid" &&
                            state.background.solidColor.toUpperCase() === hex
                              ? "border-gold scale-105 ring-2 ring-gold/50"
                              : "border-pure/20"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Gradient Presets */}
                  <div className="space-y-2 pt-1">
                    <span className="block text-[11px] text-platinum">
                      Gradient Backgrounds
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {GRADIENT_PRESETS.map((g) => (
                        <button
                          key={g.label}
                          type="button"
                          onClick={() =>
                            applyBackgroundReplacement({
                              mode: "gradient",
                              gradientFrom: g.from,
                              gradientTo: g.to,
                              gradientAngle: g.angle,
                            })
                          }
                          style={{
                            background: `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`,
                          }}
                          className="h-9 rounded-lg border border-pure/20 text-[10px] font-semibold text-pure shadow hover:border-gold"
                        >
                          <span className="rounded bg-black/45 px-1.5 py-0.5">
                            {g.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Background Image Upload */}
                  <div className="pt-1">
                    <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-platinum/30 bg-midnight/60 py-2.5 text-xs text-platinum hover:border-gold hover:text-gold transition">
                      <ImageIcon className="h-3.5 w-3.5" />
                      <span>Upload Custom Background Image</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleCustomBgUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </>
            )}

            {toolTab === "adjust" && (
              <>
                <div>
                  <span className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-gold">
                    Filter Presets
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FILTER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          commitState((prev) => ({
                            ...prev,
                            adjustments: {
                              ...INITIAL_ADJUSTMENTS,
                              ...preset.patch,
                              filterPreset: preset.id,
                            },
                          }))
                        }
                        className={`rounded-xl border px-3 py-2 text-left transition ${
                          state.adjustments.filterPreset === preset.id
                            ? "border-gold bg-gold/15 text-gold font-semibold"
                            : "border-pure/10 bg-space/50 text-platinum hover:border-pure/25"
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-1">
                  {(
                    [
                      { key: "brightness", label: "Brightness", min: -100, max: 100 },
                      { key: "contrast", label: "Contrast", min: -100, max: 100 },
                      { key: "saturation", label: "Saturation", min: -100, max: 100 },
                      { key: "exposure", label: "Exposure", min: -100, max: 100 },
                      { key: "temperature", label: "Temperature", min: -100, max: 100 },
                      { key: "tint", label: "Tint", min: -100, max: 100 },
                      { key: "sharpness", label: "Sharpness", min: 0, max: 100 },
                      { key: "blur", label: "Blur (px)", min: 0, max: 20 },
                    ] as const
                  ).map((slider) => {
                    const val = state.adjustments[slider.key];
                    return (
                      <div key={slider.key}>
                        <div className="mb-1 flex items-center justify-between">
                          <span className="text-platinum">{slider.label}</span>
                          <button
                            type="button"
                            title="Reset slider"
                            onClick={() =>
                              commitState((p) => ({
                                ...p,
                                adjustments: { ...p.adjustments, [slider.key]: 0 },
                              }))
                            }
                            className="font-mono text-[11px] text-gold hover:underline"
                          >
                            {val}
                          </button>
                        </div>
                        <input
                          type="range"
                          min={slider.min}
                          max={slider.max}
                          value={val}
                          onChange={(e) => {
                            const nextVal = Number(e.target.value);
                            setState((p) => ({
                              ...p,
                              adjustments: {
                                ...p.adjustments,
                                [slider.key]: nextVal,
                              },
                            }));
                          }}
                          onMouseUp={() =>
                            pushHistory(state, maskCanvasRef.current)
                          }
                          className="w-full accent-electric"
                        />
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {toolTab === "export" && (
              <div className="space-y-4">
                <div>
                  <span className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-gold">
                    Export Format
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: "webp", label: "WebP" },
                        { id: "png", label: "PNG" },
                        { id: "jpeg", label: "JPG" },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setExportFormat(f.id)}
                        className={`rounded-xl border py-2 font-semibold ${
                          exportFormat === f.id
                            ? "border-gold bg-gold/15 text-gold"
                            : "border-pure/15 bg-space/60 text-platinum"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  {exportFormat === "jpeg" &&
                    state.bgRemoved &&
                    state.background.mode === "transparent" && (
                      <p className="mt-1.5 text-[11px] text-amber-300">
                        JPG does not support transparency. Switch to PNG or WebP to keep transparent edges.
                      </p>
                    )}
                </div>

                {exportFormat !== "png" && (
                  <div>
                    <div className="mb-1 flex justify-between text-platinum">
                      <span>Quality & Size Optimization</span>
                      <span className="font-mono text-gold">{exportQuality}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={100}
                      value={exportQuality}
                      onChange={(e) => setExportQuality(Number(e.target.value))}
                      className="w-full accent-gold"
                    />
                  </div>
                )}

                <div className="rounded-xl border border-pure/10 bg-space/60 p-3 space-y-1 text-[11px] text-platinum/80">
                  <div className="flex justify-between">
                    <span>Output Resolution</span>
                    <span className="font-mono text-pure">
                      {finalOutDims.width} × {finalOutDims.height}px
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Estimated File Size</span>
                    <span className="font-mono text-gold">
                      {estimatedBytes > 0
                        ? `${Math.max(1, Math.round(estimatedBytes / 1024))} KB`
                        : "Calculating..."}
                    </span>
                  </div>
                </div>

                <label className="flex items-start gap-2 rounded-xl border border-pure/10 bg-space/50 p-3 text-[11px] text-platinum">
                  <input
                    type="checkbox"
                    checked={backupOriginal}
                    onChange={(e) => setBackupOriginal(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 accent-gold"
                  />
                  <span>
                    Keep a backup copy of the unedited original image in the Media Library.
                  </span>
                </label>

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    disabled={saving || loadingSource}
                    onClick={() => handleSaveAndApply("new")}
                    className="w-full flex items-center justify-center gap-2 rounded-full bg-gold py-2.5 text-xs font-bold uppercase tracking-wider text-space hover:opacity-90 disabled:opacity-45"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Save as New Image & Apply</span>
                  </button>

                  {sourceAsset && (
                    <button
                      type="button"
                      disabled={saving || loadingSource}
                      onClick={() => handleSaveAndApply("replace")}
                      className="w-full flex items-center justify-center gap-2 rounded-full border border-electric/50 bg-electric/15 py-2.5 text-xs font-semibold text-pure hover:bg-electric disabled:opacity-45"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Replace Original Asset</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={saving || loadingSource}
                    onClick={handleDownload}
                    className="w-full flex items-center justify-center gap-2 rounded-full border border-pure/20 py-2 text-xs text-platinum hover:border-pure/40 hover:text-pure"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download File</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
