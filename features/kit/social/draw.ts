/** Canvas drawing for the social image tools (browser only). */
import { containTarget, coverSource, textBox, wrapText, type Preset } from "./presets";

export type FontId = "arimo" | "carlito" | "tinos" | "cousine";

export const FONTS: Record<FontId, { label: string; family: string; file: string }> = {
  arimo: { label: "Sans (Arimo)", family: "BGT Social Arimo", file: "Arimo" },
  carlito: { label: "Rounded sans (Carlito)", family: "BGT Social Carlito", file: "Carlito" },
  tinos: { label: "Serif (Tinos)", family: "BGT Social Tinos", file: "Tinos" },
  cousine: { label: "Mono (Cousine)", family: "BGT Social Cousine", file: "Cousine" },
};

let fontsLoading: Promise<void> | null = null;

/** Register the bundled fonts once per page so canvas text can use them. */
export function loadSocialFonts(): Promise<void> {
  if (!fontsLoading) {
    fontsLoading = Promise.all(
      Object.values(FONTS).flatMap((f) =>
        (["Regular", "Bold"] as const).map(async (style) => {
          const face = new FontFace(f.family, `url(/fonts/${f.file}-${style}.ttf)`, { weight: style === "Bold" ? "700" : "400" });
          document.fonts.add(await face.load());
        })
      )
    ).then(() => undefined);
    fontsLoading.catch(() => {
      fontsLoading = null;
    });
  }
  return fontsLoading;
}

export interface Design {
  bg: "solid" | "gradient" | "photo";
  color1: string;
  color2: string;
  angle: number;
  focusX: number;
  focusY: number;
  zoom: number;
  /** Dark layer over a photo, 0–80 %. */
  darken: number;
  label: string;
  headline: string;
  subline: string;
  font: FontId;
  align: "left" | "center";
  place: "top" | "middle" | "bottom";
  textColor: string;
  accent: string;
  accentLine: boolean;
  /** Text size, % of the automatic size. */
  size: number;
}

export interface DrawInfo {
  /** The headline had to be made smaller than asked to fit. */
  shrunk: boolean;
  headlinePx: number;
}

function gradient(ctx: CanvasRenderingContext2D, w: number, h: number, angle: number, c1: string, c2: string) {
  const rad = ((angle - 90) * Math.PI) / 180;
  const half = (Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad))) / 2;
  const cx = w / 2;
  const cy = h / 2;
  const g = ctx.createLinearGradient(cx - Math.cos(rad) * half, cy - Math.sin(rad) * half, cx + Math.cos(rad) * half, cy + Math.sin(rad) * half);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  return g;
}

/** Draw a photo covering the whole canvas (focus and zoom pick the part that shows). */
export function drawCover(ctx: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, w: number, h: number, focusX: number, focusY: number, zoom: number) {
  const s = coverSource(img.width, img.height, w, h, focusX, focusY, zoom);
  ctx.drawImage(img, s.x, s.y, s.w, s.h, 0, 0, w, h);
}

export function drawContain(ctx: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, w: number, h: number) {
  const t = containTarget(img.width, img.height, w, h);
  ctx.drawImage(img, t.x, t.y, t.w, t.h);
}

export function drawDesign(ctx: CanvasRenderingContext2D, d: Design, p: Preset, photo: HTMLImageElement | ImageBitmap | null): DrawInfo {
  const { w, h } = p;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = d.color1;
  ctx.fillRect(0, 0, w, h);
  if (d.bg === "gradient") {
    ctx.fillStyle = gradient(ctx, w, h, d.angle, d.color1, d.color2);
    ctx.fillRect(0, 0, w, h);
  } else if (d.bg === "photo" && photo) {
    drawCover(ctx, photo, w, h, d.focusX, d.focusY, d.zoom);
    if (d.darken > 0) {
      ctx.fillStyle = `rgba(0,0,0,${Math.min(80, d.darken) / 100})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  const box = textBox(p);
  const family = FONTS[d.font].family;
  const auto = Math.min(w, h) * (p.h / p.w > 1.2 ? 0.085 : 0.11);
  let hp = Math.max(8, (auto * d.size) / 100);
  const blocks = (px: number) => {
    const sp = px * 0.45;
    const lp = Math.max(12, px * 0.3);
    ctx.font = `700 ${px}px "${family}"`;
    const head = d.headline.trim() ? wrapText(d.headline.trim(), box.w, (s) => ctx.measureText(s).width) : [];
    ctx.font = `400 ${sp}px "${family}"`;
    const sub = d.subline.trim() ? wrapText(d.subline.trim(), box.w, (s) => ctx.measureText(s).width) : [];
    ctx.font = `700 ${lp}px "${family}"`;
    const lab = d.label.trim() ? wrapText(d.label.trim(), box.w, (s) => ctx.measureText(s).width) : [];
    const widest = Math.max(
      0,
      ...head.map((l) => ((ctx.font = `700 ${px}px "${family}"`), ctx.measureText(l).width)),
      ...sub.map((l) => ((ctx.font = `400 ${sp}px "${family}"`), ctx.measureText(l).width))
    );
    const accentH = d.accentLine ? px * 0.12 + px * 0.35 : 0;
    const labH = lab.length ? lab.length * lp * 1.3 + px * 0.25 : 0;
    const headH = head.length * px * 1.12;
    const subH = sub.length ? px * 0.3 + sub.length * sp * 1.35 : 0;
    return { sp, lp, head, sub, lab, accentH, labH, headH, subH, total: accentH + labH + headH + subH, widest };
  };
  let b = blocks(hp);
  let shrunk = false;
  while ((b.total > box.h || b.widest > box.w + 1) && hp > 10) {
    hp *= 0.92;
    shrunk = true;
    b = blocks(hp);
  }

  let y = d.place === "top" ? box.y : d.place === "bottom" ? box.y + box.h - b.total : box.y + (box.h - b.total) / 2;
  const x = d.align === "center" ? box.x + box.w / 2 : box.x;
  ctx.textAlign = d.align === "center" ? "center" : "left";
  ctx.textBaseline = "top";
  if (d.bg === "photo" && photo) {
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = hp * 0.2;
  }

  if (d.accentLine) {
    const lw = hp * 1.4;
    const lh = hp * 0.12;
    ctx.fillStyle = d.accent;
    ctx.fillRect(d.align === "center" ? x - lw / 2 : x, y, lw, lh);
    y += b.accentH;
  }
  ctx.fillStyle = d.textColor;
  if (b.lab.length) {
    ctx.font = `700 ${b.lp}px "${family}"`;
    ctx.globalAlpha = 0.85;
    for (const l of b.lab) {
      ctx.fillText(l, x, y);
      y += b.lp * 1.3;
    }
    ctx.globalAlpha = 1;
    y += hp * 0.25;
  }
  ctx.font = `700 ${hp}px "${family}"`;
  for (const l of b.head) {
    ctx.fillText(l, x, y + hp * 0.04);
    y += hp * 1.12;
  }
  if (b.sub.length) {
    y += hp * 0.3;
    ctx.font = `400 ${b.sp}px "${family}"`;
    ctx.globalAlpha = 0.9;
    for (const l of b.sub) {
      ctx.fillText(l, x, y);
      y += b.sp * 1.35;
    }
  }
  ctx.restore();
  return { shrunk, headlinePx: Math.round(hp) };
}

export function canvasBlob(canvas: HTMLCanvasElement, type: "image/png" | "image/jpeg"): Promise<Blob> {
  return new Promise((res, rej) =>
    canvas.toBlob((blob) => (blob ? res(blob) : rej(new Error("This browser couldn't create the image."))), type, 0.92)
  );
}

/** Read an image file into a decoded image (EXIF rotation applied by the browser). */
export async function readImage(file: File): Promise<ImageBitmap> {
  if (!file.type.startsWith("image/")) throw new Error("That file isn't an image. Choose a JPG, PNG, WebP or GIF.");
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This image couldn't be opened. Try saving it as JPG or PNG first.");
  }
}
