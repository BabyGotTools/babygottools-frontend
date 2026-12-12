/** Text on images: one drawing routine shared by Add Text, Meme, Caption and Watermark (browser only). */
import { FONTS, type FontId } from "../social/draw";
import { wrapText } from "../social/presets";

export interface TextLayer {
  text: string;
  font: FontId;
  /** Font size as % of the image width (so it looks the same on any image size). */
  size: number;
  bold: boolean;
  italic: boolean;
  uppercase: boolean;
  color: string;
  /** Outline colour and width (width as % of the font size; 0 = none). */
  stroke: string;
  strokeWidth: number;
  shadow: boolean;
  /** Background box colour ("" = none) and its opacity 0–100. */
  box: string;
  boxOpacity: number;
  align: CanvasTextAlign;
  /** Where the block sits, as fractions of the image (0–1). */
  x: number;
  y: number;
  /** Which part of the block (x, y) refers to vertically. */
  anchor: "top" | "middle" | "bottom";
  /** Wrap width as a fraction of the image width. */
  width: number;
  /** Degrees clockwise. */
  rotate: number;
  /** 0–100. */
  opacity: number;
}

export const LAYER_DEFAULTS: TextLayer = {
  text: "Your text here",
  font: "arimo",
  size: 7,
  bold: true,
  italic: false,
  uppercase: false,
  color: "#ffffff",
  stroke: "#000000",
  strokeWidth: 0,
  shadow: true,
  box: "",
  boxOpacity: 60,
  align: "center",
  x: 0.5,
  y: 0.5,
  anchor: "middle",
  width: 0.9,
  rotate: 0,
  opacity: 100,
};

export const fontCss = (l: Pick<TextLayer, "font" | "bold" | "italic">, px: number) => `${l.italic ? "italic " : ""}${l.bold ? 700 : 400} ${px}px "${FONTS[l.font].family}", Arial, sans-serif`;

export interface Drawn {
  /** Unrotated bounding box in canvas pixels (for hit-testing and handles). */
  x: number;
  y: number;
  w: number;
  h: number;
}

const rgba = (hex: string, a: number) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/** Measure the wrapped lines of a layer on a W×H image. */
export function layoutLayer(g: CanvasRenderingContext2D, l: TextLayer, W: number) {
  const px = Math.max(4, (l.size / 100) * W);
  g.font = fontCss(l, px);
  const text = l.uppercase ? l.text.toUpperCase() : l.text;
  const maxW = Math.max(px, l.width * W);
  const lines = wrapText(text, maxW, (s) => g.measureText(s).width);
  const lineH = px * 1.18;
  const textW = Math.min(maxW, Math.max(1, ...lines.map((s) => g.measureText(s).width)));
  return { px, lines, lineH, textW, textH: lines.length * lineH };
}

/** Draw a text layer and return its box. */
export function drawLayer(g: CanvasRenderingContext2D, l: TextLayer, W: number, H: number): Drawn {
  const { px, lines, lineH, textW, textH } = layoutLayer(g, l, W);
  const pad = l.box ? px * 0.35 : 0;
  const bw = textW + pad * 2, bh = textH + pad * 2;
  const cx = l.x * W;
  const left = l.align === "left" ? cx - pad : l.align === "right" ? cx - bw + pad : cx - bw / 2;
  const top = l.anchor === "top" ? l.y * H : l.anchor === "bottom" ? l.y * H - bh : l.y * H - bh / 2;
  g.save();
  g.globalAlpha = Math.max(0, Math.min(1, l.opacity / 100));
  if (l.rotate) {
    g.translate(left + bw / 2, top + bh / 2);
    g.rotate((l.rotate * Math.PI) / 180);
    g.translate(-(left + bw / 2), -(top + bh / 2));
  }
  if (l.box) {
    g.fillStyle = rgba(l.box, l.boxOpacity / 100);
    g.beginPath();
    g.roundRect(left, top, bw, bh, px * 0.2);
    g.fill();
  }
  g.font = fontCss(l, px);
  g.textAlign = l.align;
  g.textBaseline = "middle";
  g.lineJoin = "round";
  const tx = l.align === "left" ? left + pad : l.align === "right" ? left + bw - pad : left + bw / 2;
  lines.forEach((line, i) => {
    const ty = top + pad + lineH * (i + 0.5);
    if (l.shadow) {
      g.shadowColor = "rgba(0,0,0,0.55)";
      g.shadowBlur = px * 0.18;
      g.shadowOffsetY = px * 0.05;
    }
    if (l.strokeWidth > 0) {
      g.strokeStyle = l.stroke;
      g.lineWidth = (l.strokeWidth / 100) * px * 2;
      g.strokeText(line, tx, ty);
      g.shadowColor = "transparent";
    }
    g.fillStyle = l.color;
    g.fillText(line, tx, ty);
    g.shadowColor = "transparent";
  });
  g.restore();
  return { x: left, y: top, w: bw, h: bh };
}

/** Caption bar: a band above or below the image (or across its bottom) holding wrapped text. */
export interface CaptionOptions {
  text: string;
  font: FontId;
  /** % of image width. */
  size: number;
  bold: boolean;
  italic: boolean;
  color: string;
  background: string;
  position: "below" | "above" | "overlay";
  align: CanvasTextAlign;
  /** Padding as % of the font size. */
  padding: number;
}

export function drawCaption(src: CanvasImageSource & { width: number; height: number }, o: CaptionOptions, measureCanvas?: HTMLCanvasElement): HTMLCanvasElement {
  const W = src.width, H = src.height;
  const m = (measureCanvas ?? document.createElement("canvas")).getContext("2d")!;
  const px = Math.max(6, (o.size / 100) * W);
  const pad = (o.padding / 100) * px;
  m.font = fontCss(o, px);
  const lines = o.text.trim() ? wrapText(o.text.trim(), W - pad * 2, (s) => m.measureText(s).width) : [];
  const lineH = px * 1.25;
  const band = lines.length ? lines.length * lineH + pad * 2 : 0;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = Math.round(o.position === "overlay" ? H : H + band);
  const g = c.getContext("2d")!;
  const imgY = o.position === "above" ? band : 0;
  g.drawImage(src, 0, imgY);
  if (!band) return c;
  const bandY = o.position === "above" ? 0 : o.position === "below" ? H : H - band;
  g.fillStyle = o.position === "overlay" ? rgba(o.background, 0.7) : o.background;
  g.fillRect(0, bandY, W, band);
  g.font = fontCss(o, px);
  g.fillStyle = o.color;
  g.textAlign = o.align;
  g.textBaseline = "middle";
  const x = o.align === "left" ? pad : o.align === "right" ? W - pad : W / 2;
  lines.forEach((line, i) => g.fillText(line, x, bandY + pad + lineH * (i + 0.5)));
  return c;
}
