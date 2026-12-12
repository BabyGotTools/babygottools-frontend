/** Size and naming rules for the batch image processor. */

export type ResizeMode = "none" | "fit" | "width" | "height" | "percent";

export interface FitOptions {
  mode: ResizeMode;
  w: number;
  h: number;
  percent: number;
  /** Allow making small images larger. */
  enlarge: boolean;
}

/** Output size, keeping the aspect ratio; never below 1 × 1 pixel. */
export function fitSize(srcW: number, srcH: number, o: FitOptions): [number, number] {
  let scale = 1;
  if (o.mode === "fit") scale = Math.min(o.w / srcW, o.h / srcH);
  else if (o.mode === "width") scale = o.w / srcW;
  else if (o.mode === "height") scale = o.h / srcH;
  else if (o.mode === "percent") scale = o.percent / 100;
  if (o.mode !== "percent" && !o.enlarge) scale = Math.min(1, scale);
  if (!Number.isFinite(scale) || scale <= 0) scale = 1;
  return [Math.max(1, Math.round(srcW * scale)), Math.max(1, Math.round(srcH * scale))];
}

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** "photos/IMG 1.HEIC" + webp + "-small" → "photos/IMG 1-small.webp" (folders kept). */
export function outputName(path: string, type: string, suffix: string): string {
  const slash = path.lastIndexOf("/");
  const folder = slash >= 0 ? path.slice(0, slash + 1) : "";
  const file = path.slice(slash + 1);
  const dot = file.lastIndexOf(".");
  const base = dot > 0 ? file.slice(0, dot) : file;
  return `${folder}${base}${suffix.replace(/[<>:"/\\|?*]/g, "")}.${EXT[type] ?? "png"}`;
}
