export type AspectPresetId =
  | "free"
  | "original"
  | "1:1"
  | "4:5"
  | "16:9"
  | "3:2"
  | "9:16";

export type FilterPresetId =
  | "none"
  | "vivid"
  | "warm_studio"
  | "cool_tech"
  | "bw_noir"
  | "muted"
  | "golden_hour"
  | "crisp";

export type BackgroundMode =
  | "none"
  | "transparent"
  | "auto"
  | "solid"
  | "gradient"
  | "image";

export type ExportFormat = "webp" | "png" | "jpeg";

export interface CropRect {
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  width: number; // 0..1 normalized
  height: number; // 0..1 normalized
}

export interface ImageAdjustments {
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  exposure: number; // -100..100
  temperature: number; // -100..100
  tint: number; // -100..100
  sharpness: number; // 0..100
  blur: number; // 0..20 px
  filterPreset: FilterPresetId;
}

export interface BackgroundConfig {
  mode: BackgroundMode;
  solidColor: string;
  gradientFrom: string;
  gradientTo: string;
  gradientAngle: number;
  imageUrl: string | null;
}

export interface ImageEditorState {
  crop: CropRect;
  aspectPreset: AspectPresetId;
  zoom: number; // 1..3
  rotate90: 0 | 90 | 180 | 270;
  straightenDeg: number; // -45..45
  flipH: boolean;
  flipV: boolean;
  resizeWidth: number | null;
  resizeHeight: number | null;
  lockResizeAspect: boolean;
  bgRemoved: boolean;
  background: BackgroundConfig;
  adjustments: ImageAdjustments;
}

export const INITIAL_ADJUSTMENTS: ImageAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  exposure: 0,
  temperature: 0,
  tint: 0,
  sharpness: 0,
  blur: 0,
  filterPreset: "none",
};

export const INITIAL_BACKGROUND: BackgroundConfig = {
  mode: "none",
  solidColor: "#080f24",
  gradientFrom: "#080f24",
  gradientTo: "#397bff",
  gradientAngle: 135,
  imageUrl: null,
};

export const INITIAL_EDITOR_STATE: ImageEditorState = {
  crop: { x: 0, y: 0, width: 1, height: 1 },
  aspectPreset: "free",
  zoom: 1,
  rotate90: 0,
  straightenDeg: 0,
  flipH: false,
  flipV: false,
  resizeWidth: null,
  resizeHeight: null,
  lockResizeAspect: true,
  bgRemoved: false,
  background: { ...INITIAL_BACKGROUND },
  adjustments: { ...INITIAL_ADJUSTMENTS },
};

export const ASPECT_PRESETS: Array<{
  id: AspectPresetId;
  label: string;
  ratio: number | null;
}> = [
  { id: "free", label: "Freeform", ratio: null },
  { id: "original", label: "Original", ratio: null },
  { id: "1:1", label: "1:1 Square", ratio: 1 },
  { id: "4:5", label: "4:5 Portrait", ratio: 4 / 5 },
  { id: "16:9", label: "16:9 Wide", ratio: 16 / 9 },
  { id: "3:2", label: "3:2 Photo", ratio: 3 / 2 },
  { id: "9:16", label: "9:16 Story", ratio: 9 / 16 },
];

export const SOLID_PALETTE = [
  "#FFFFFF",
  "#F8FAFC",
  "#050508",
  "#080F24",
  "#1E293B",
  "#397BFF",
  "#D4AF37",
  "#10B981",
  "#F43F5E",
  "#8B5CF6",
  "#F59E0B",
  "#EC4899",
];

export const GRADIENT_PRESETS: Array<{
  label: string;
  from: string;
  to: string;
  angle: number;
}> = [
  { label: "Midnight Gold", from: "#080F24", to: "#D4AF37", angle: 135 },
  { label: "Electric Deep", from: "#050508", to: "#397BFF", angle: 135 },
  { label: "Studio Pearl", from: "#F8FAFC", to: "#CBD5E1", angle: 145 },
  { label: "Royal Aurora", from: "#1E1B4B", to: "#0EA5E9", angle: 120 },
  { label: "Sunset Amber", from: "#7C2D12", to: "#F59E0B", angle: 135 },
  { label: "Emerald Slate", from: "#064E3B", to: "#0F172A", angle: 160 },
];

export const FILTER_PRESETS: Array<{
  id: FilterPresetId;
  label: string;
  patch: Partial<ImageAdjustments>;
}> = [
  { id: "none", label: "Original", patch: {} },
  {
    id: "vivid",
    label: "Vivid",
    patch: { contrast: 16, saturation: 28, sharpness: 15 },
  },
  {
    id: "warm_studio",
    label: "Warm Studio",
    patch: { temperature: 22, brightness: 6, contrast: 8 },
  },
  {
    id: "cool_tech",
    label: "Cool Tech",
    patch: { temperature: -20, contrast: 14, saturation: 10 },
  },
  {
    id: "bw_noir",
    label: "B&W Noir",
    patch: { saturation: -100, contrast: 28, brightness: -4 },
  },
  {
    id: "muted",
    label: "Muted",
    patch: { saturation: -32, contrast: -8, brightness: 5 },
  },
  {
    id: "golden_hour",
    label: "Golden Hour",
    patch: { temperature: 32, exposure: 8, saturation: 18 },
  },
  {
    id: "crisp",
    label: "Crisp Detail",
    patch: { sharpness: 45, contrast: 18, exposure: 4 },
  },
];

export function isValidHexColor(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(value.trim());
}

export async function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image."));
    img.src = src;
  });
}

export function extractWorkingCanvas(
  img: HTMLImageElement,
  maxEdge = 2200
): HTMLCanvasElement {
  const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");
  ctx.drawImage(img, 0, 0, width, height);
  return canvas;
}

export function createAlphaMaskFromCutout(
  cutoutImg: HTMLImageElement,
  width: number,
  height: number
): HTMLCanvasElement {
  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = width;
  maskCanvas.height = height;
  const ctx = maskCanvas.getContext("2d");
  if (!ctx) throw new Error("Mask canvas context unavailable.");
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(cutoutImg, 0, 0, width, height);
  // Keep only the alpha channel as white RGBA with original alpha matte
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 255;
    data[i + 1] = 255;
    data[i + 2] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  return maskCanvas;
}

export function cloneCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement("canvas");
  copy.width = source.width;
  copy.height = source.height;
  const ctx = copy.getContext("2d");
  if (ctx) ctx.drawImage(source, 0, 0);
  return copy;
}

export function paintMaskBrush(
  maskCanvas: HTMLCanvasElement,
  normX: number,
  normY: number,
  radiusPx: number,
  softness: number,
  mode: "erase" | "restore"
): void {
  const ctx = maskCanvas.getContext("2d");
  if (!ctx) return;
  const cx = normX * maskCanvas.width;
  const cy = normY * maskCanvas.height;
  const r = Math.max(2, radiusPx);

  ctx.save();
  ctx.globalCompositeOperation =
    mode === "erase" ? "destination-out" : "source-over";

  const innerStop = Math.max(0, Math.min(0.95, 1 - softness));
  const grad = ctx.createRadialGradient(cx, cy, r * innerStop, cx, cy, r);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function detectAutoBackdropColors(
  sourceCanvas: HTMLCanvasElement
): { from: string; to: string } {
  const ctx = sourceCanvas.getContext("2d");
  if (!ctx) return { from: "#080f24", to: "#397bff" };
  const sampleW = 24;
  const sampleH = 24;
  const tmp = document.createElement("canvas");
  tmp.width = sampleW;
  tmp.height = sampleH;
  const tctx = tmp.getContext("2d");
  if (!tctx) return { from: "#080f24", to: "#397bff" };
  tctx.drawImage(sourceCanvas, 0, 0, sampleW, sampleH);
  const { data } = tctx.getImageData(0, 0, sampleW, sampleH);
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 32) continue;
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
    count += 1;
  }
  if (count === 0) return { from: "#080f24", to: "#397bff" };
  const avgLum = (0.299 * (r / count) + 0.587 * (g / count) + 0.114 * (b / count)) / 255;
  // High-contrast studio backdrop: dark subject -> bright neutral studio, light subject -> midnight slate
  if (avgLum < 0.45) {
    return { from: "#f1f5f9", to: "#cbd5e1" };
  }
  return { from: "#080f24", to: "#1e293b" };
}

function applyConvolutionSharpness(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  amount01: number
) {
  if (amount01 <= 0.01) return;
  const src = ctx.getImageData(0, 0, width, height);
  const dst = ctx.createImageData(width, height);
  const s = src.data;
  const d = dst.data;
  const strength = amount01 * 1.15;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        d[idx] = s[idx];
        d[idx + 1] = s[idx + 1];
        d[idx + 2] = s[idx + 2];
        d[idx + 3] = s[idx + 3];
        continue;
      }
      const up = ((y - 1) * width + x) * 4;
      const dn = ((y + 1) * width + x) * 4;
      const lf = (y * width + (x - 1)) * 4;
      const rt = (y * width + (x + 1)) * 4;

      for (let c = 0; c < 3; c++) {
        const lap =
          s[idx + c] * (1 + 4 * strength) -
          strength * (s[up + c] + s[dn + c] + s[lf + c] + s[rt + c]);
        d[idx + c] = Math.max(0, Math.min(255, lap));
      }
      d[idx + 3] = s[idx + 3];
    }
  }
  ctx.putImageData(dst, 0, 0);
}

function applyTemperatureAndTint(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  temperature: number,
  tint: number
) {
  if (temperature === 0 && tint === 0) return;
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const warmShift = (temperature / 100) * 38;
  const tintShift = (tint / 100) * 32;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    data[i] = Math.max(0, Math.min(255, data[i] + warmShift + tintShift * 0.4));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] - tintShift * 0.7));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] - warmShift + tintShift * 0.4));
  }
  ctx.putImageData(imgData, 0, 0);
}

export function getOrientedDimensions(
  srcW: number,
  srcH: number,
  rotate90: 0 | 90 | 180 | 270
): { width: number; height: number } {
  if (rotate90 === 90 || rotate90 === 270) {
    return { width: srcH, height: srcW };
  }
  return { width: srcW, height: srcH };
}

export function buildCssFilterString(adj: ImageAdjustments): string {
  const b = Math.max(0.1, 1 + adj.brightness / 100 + adj.exposure / 115);
  const c = Math.max(0.1, 1 + adj.contrast / 100);
  const s = Math.max(0, 1 + adj.saturation / 100);
  const blurPart = adj.blur > 0 ? ` blur(${adj.blur.toFixed(1)}px)` : "";
  return `brightness(${b.toFixed(3)}) contrast(${c.toFixed(3)}) saturate(${s.toFixed(3)})${blurPart}`;
}

export function renderEditedComposite(params: {
  sourceCanvas: HTMLCanvasElement;
  maskCanvas: HTMLCanvasElement | null;
  bgImageEl: HTMLImageElement | null;
  state: ImageEditorState;
  maxPreviewEdge?: number;
}): HTMLCanvasElement {
  const { sourceCanvas, maskCanvas, bgImageEl, state, maxPreviewEdge } = params;
  const oriented = getOrientedDimensions(
    sourceCanvas.width,
    sourceCanvas.height,
    state.rotate90
  );

  // 1. Build masked subject canvas at working resolution
  const subjectRaw = document.createElement("canvas");
  subjectRaw.width = sourceCanvas.width;
  subjectRaw.height = sourceCanvas.height;
  const sCtx = subjectRaw.getContext("2d");
  if (!sCtx) throw new Error("Subject canvas unavailable.");

  sCtx.filter = buildCssFilterString(state.adjustments);
  sCtx.drawImage(sourceCanvas, 0, 0);
  sCtx.filter = "none";

  applyTemperatureAndTint(
    sCtx,
    subjectRaw.width,
    subjectRaw.height,
    state.adjustments.temperature,
    state.adjustments.tint
  );

  if (state.bgRemoved && maskCanvas) {
    sCtx.globalCompositeOperation = "destination-in";
    sCtx.drawImage(maskCanvas, 0, 0, subjectRaw.width, subjectRaw.height);
    sCtx.globalCompositeOperation = "source-over";
  }

  // 2. Transform oriented canvas (rotate + straighten + flip + zoom)
  const orientedCanvas = document.createElement("canvas");
  orientedCanvas.width = oriented.width;
  orientedCanvas.height = oriented.height;
  const oCtx = orientedCanvas.getContext("2d");
  if (!oCtx) throw new Error("Oriented canvas unavailable.");

  oCtx.save();
  oCtx.translate(oriented.width / 2, oriented.height / 2);
  const totalRad = ((state.rotate90 + state.straightenDeg) * Math.PI) / 180;
  oCtx.rotate(totalRad);
  oCtx.scale(
    (state.flipH ? -1 : 1) * state.zoom,
    (state.flipV ? -1 : 1) * state.zoom
  );
  oCtx.drawImage(
    subjectRaw,
    -sourceCanvas.width / 2,
    -sourceCanvas.height / 2
  );
  oCtx.restore();

  // 3. Determine cropped + resized output dimensions
  const sx = Math.max(0, Math.round(state.crop.x * oriented.width));
  const sy = Math.max(0, Math.round(state.crop.y * oriented.height));
  const sw = Math.max(
    1,
    Math.min(oriented.width - sx, Math.round(state.crop.width * oriented.width))
  );
  const sh = Math.max(
    1,
    Math.min(oriented.height - sy, Math.round(state.crop.height * oriented.height))
  );

  let outW = state.resizeWidth && state.resizeWidth > 0 ? state.resizeWidth : sw;
  let outH = state.resizeHeight && state.resizeHeight > 0 ? state.resizeHeight : sh;

  if (maxPreviewEdge && Math.max(outW, outH) > maxPreviewEdge) {
    const scale = maxPreviewEdge / Math.max(outW, outH);
    outW = Math.max(1, Math.round(outW * scale));
    outH = Math.max(1, Math.round(outH * scale));
  }

  const outCanvas = document.createElement("canvas");
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) throw new Error("Output canvas unavailable.");

  // 4. Draw replacement background behind subject when bgRemoved is active
  if (state.bgRemoved && state.background.mode !== "transparent" && state.background.mode !== "none") {
    const bg = state.background;
    if (bg.mode === "solid") {
      outCtx.fillStyle = isValidHexColor(bg.solidColor) ? bg.solidColor : "#080f24";
      outCtx.fillRect(0, 0, outW, outH);
    } else if (bg.mode === "gradient" || bg.mode === "auto") {
      const autoColors =
        bg.mode === "auto"
          ? detectAutoBackdropColors(sourceCanvas)
          : { from: bg.gradientFrom, to: bg.gradientTo };
      const rad = ((bg.gradientAngle - 90) * Math.PI) / 180;
      const cx = outW / 2;
      const cy = outH / 2;
      const r = Math.hypot(outW, outH) / 2;
      const grad = outCtx.createLinearGradient(
        cx - Math.cos(rad) * r,
        cy - Math.sin(rad) * r,
        cx + Math.cos(rad) * r,
        cy + Math.sin(rad) * r
      );
      grad.addColorStop(0, isValidHexColor(autoColors.from) ? autoColors.from : "#080f24");
      grad.addColorStop(1, isValidHexColor(autoColors.to) ? autoColors.to : "#397bff");
      outCtx.fillStyle = grad;
      outCtx.fillRect(0, 0, outW, outH);
    } else if (bg.mode === "image" && bgImageEl) {
      const imgRatio = bgImageEl.width / Math.max(1, bgImageEl.height);
      const outRatio = outW / Math.max(1, outH);
      let dw = outW;
      let dh = outH;
      let dx = 0;
      let dy = 0;
      if (imgRatio > outRatio) {
        dh = outH;
        dw = outH * imgRatio;
        dx = (outW - dw) / 2;
      } else {
        dw = outW;
        dh = outW / imgRatio;
        dy = (outH - dh) / 2;
      }
      outCtx.drawImage(bgImageEl, dx, dy, dw, dh);
    }
  }

  // 5. Draw cropped & resized subject on top
  outCtx.drawImage(orientedCanvas, sx, sy, sw, sh, 0, 0, outW, outH);

  // 6. Sharpness convolution on final output (fast at output resolution)
  if (state.adjustments.sharpness > 0) {
    applyConvolutionSharpness(
      outCtx,
      outW,
      outH,
      state.adjustments.sharpness / 100
    );
  }

  return outCanvas;
}

export async function exportEditedCanvas(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  qualityPct: number
): Promise<{
  dataUrl: string;
  mimeType: string;
  fileSize: number;
}> {
  const mime =
    format === "png"
      ? "image/png"
      : format === "jpeg"
      ? "image/jpeg"
      : "image/webp";
  const q = Math.max(0.4, Math.min(1, qualityPct / 100));

  let exportSource = canvas;
  if (format === "jpeg") {
    // Flatten transparent pixels cleanly onto white for JPEG
    const flat = document.createElement("canvas");
    flat.width = canvas.width;
    flat.height = canvas.height;
    const fCtx = flat.getContext("2d");
    if (fCtx) {
      fCtx.fillStyle = "#ffffff";
      fCtx.fillRect(0, 0, flat.width, flat.height);
      fCtx.drawImage(canvas, 0, 0);
      exportSource = flat;
    }
  }

  let dataUrl = exportSource.toDataURL(mime, format === "png" ? undefined : q);
  let actualMime = mime;
  if (format === "webp" && !dataUrl.startsWith("data:image/webp")) {
    dataUrl = exportSource.toDataURL("image/png");
    actualMime = "image/png";
  }

  const base64Len = dataUrl.split(",")[1]?.length ?? 0;
  const fileSize = Math.round((base64Len * 3) / 4);
  return { dataUrl, mimeType: actualMime, fileSize };
}
