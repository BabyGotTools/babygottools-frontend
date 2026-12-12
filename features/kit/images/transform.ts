/** Canvas transforms shared by the rotate and batch transform tools (browser only). */
import { ratioCrop, rotatedSize, straightenSize } from "./geometry";

export type RotateFill = "expand" | "crop";

export interface TransformOptions {
  /** Degrees clockwise. */
  angle: number;
  flipH: boolean;
  flipV: boolean;
  /** expand: grow the canvas so nothing is cut; crop: cut to the largest upright rectangle (straighten). */
  fill: RotateFill;
  /** Background for the corners an expanded rotation uncovers ("" = transparent). */
  background: string;
}

export function rotateCanvas(src: CanvasImageSource & { width: number; height: number }, o: TransformOptions): HTMLCanvasElement {
  const w = src.width, h = src.height;
  const quarter = ((Math.round(o.angle) % 360) + 360) % 360;
  const right = quarter % 90 === 0 && Math.abs(o.angle - Math.round(o.angle)) < 1e-9;
  let [cw, ch] = o.fill === "crop" && !right ? straightenSize(w, h, o.angle) : rotatedSize(w, h, o.angle);
  if (right && (quarter === 90 || quarter === 270)) [cw, ch] = [h, w];
  else if (right) [cw, ch] = [w, h];
  const c = document.createElement("canvas");
  c.width = Math.max(1, cw);
  c.height = Math.max(1, ch);
  const g = c.getContext("2d")!;
  if (o.background && o.fill === "expand") {
    g.fillStyle = o.background;
    g.fillRect(0, 0, c.width, c.height);
  }
  g.imageSmoothingQuality = "high";
  g.translate(c.width / 2, c.height / 2);
  g.rotate((o.angle * Math.PI) / 180);
  g.scale(o.flipH ? -1 : 1, o.flipV ? -1 : 1);
  g.drawImage(src, -w / 2, -h / 2);
  return c;
}

export type RatioMode = "none" | "crop" | "pad";

/** Crop to a ratio (centred, or by focus) or pad out to it with a background colour. */
export function toRatio(src: HTMLCanvasElement, ratio: number, mode: RatioMode, background: string, fx = 0.5, fy = 0.5): HTMLCanvasElement {
  if (mode === "none") return src;
  const w = src.width, h = src.height;
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  if (mode === "crop") {
    const r = ratioCrop(w, h, ratio, fx, fy);
    c.width = r.w;
    c.height = r.h;
    g.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    return c;
  }
  let W = w, H = Math.round(w / ratio);
  if (H < h) {
    H = h;
    W = Math.round(h * ratio);
  }
  c.width = W;
  c.height = H;
  if (background) {
    g.fillStyle = background;
    g.fillRect(0, 0, W, H);
  }
  g.drawImage(src, Math.round((W - w) / 2), Math.round((H - h) / 2));
  return c;
}
