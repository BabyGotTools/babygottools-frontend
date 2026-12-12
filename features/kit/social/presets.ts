/**
 * Social image sizes and the parts of each image a platform covers or crops.
 * Sizes are the platforms' recommended upload sizes (checked December 2026). Zones marked
 * approximate depend on screen size; they are guides, drawn on the preview only.
 */

export interface Zone {
  label: string;
  /** "keep": stays visible everywhere (put text inside it). "covered": hidden by buttons, a profile photo or a crop. */
  kind: "keep" | "covered";
  shape: "rect" | "circle";
  /** Pixels in the image. For circles, x/y is the centre and w is the diameter. */
  x: number;
  y: number;
  w: number;
  h: number;
  approximate?: boolean;
}

export interface Preset {
  id: string;
  platform: string;
  label: string;
  w: number;
  h: number;
  zones: Zone[];
  /** One line under the preview. */
  note?: string;
}

export const PRESETS: Preset[] = [
  {
    id: "instagram-square",
    platform: "Instagram",
    label: "Post, square",
    w: 1080,
    h: 1080,
    zones: [{ label: "Profile grid shows this 3:4 crop", kind: "keep", shape: "rect", x: 135, y: 0, w: 810, h: 1080 }],
    note: "Your profile grid shows posts as 3:4 tiles, so the left and right edges are hidden there.",
  },
  {
    id: "instagram-portrait",
    platform: "Instagram",
    label: "Post, portrait 4:5",
    w: 1080,
    h: 1350,
    zones: [{ label: "Profile grid shows this 3:4 crop", kind: "keep", shape: "rect", x: 34, y: 0, w: 1012, h: 1350 }],
    note: "Portrait posts take the most room in the feed.",
  },
  {
    id: "instagram-story",
    platform: "Instagram",
    label: "Story / Reel cover",
    w: 1080,
    h: 1920,
    zones: [
      { label: "Profile name and progress bar", kind: "covered", shape: "rect", x: 0, y: 0, w: 1080, h: 250 },
      { label: "Reply box and buttons", kind: "covered", shape: "rect", x: 0, y: 1580, w: 1080, h: 340 },
    ],
    note: "Keep text out of the top 250 px and bottom 340 px, where Instagram draws its own controls.",
  },
  {
    id: "linkedin-banner",
    platform: "LinkedIn",
    label: "Profile banner",
    w: 1584,
    h: 396,
    zones: [{ label: "Profile photo (desktop)", kind: "covered", shape: "circle", x: 200, y: 396, w: 300, h: 300, approximate: true }],
    note: "Your profile photo covers the lower left, and phones crop the sides a little.",
  },
  { id: "linkedin-post", platform: "LinkedIn", label: "Post / article cover", w: 1200, h: 627, zones: [] },
  {
    id: "og-image",
    platform: "Website",
    label: "Open Graph link preview",
    w: 1200,
    h: 630,
    zones: [{ label: "Square crop used by some chat apps", kind: "keep", shape: "rect", x: 285, y: 0, w: 630, h: 630 }],
    note: "Most sites show the whole image; some chat apps show only a square from the middle.",
  },
  {
    id: "x-header",
    platform: "X (Twitter)",
    label: "Profile header",
    w: 1500,
    h: 500,
    zones: [{ label: "Profile photo", kind: "covered", shape: "circle", x: 205, y: 500, w: 335, h: 335, approximate: true }],
    note: "Your profile photo overlaps the lower left; some screens also crop the top and bottom slightly.",
  },
  { id: "x-post", platform: "X (Twitter)", label: "Post image 16:9", w: 1600, h: 900, zones: [], note: "A single 16:9 image is shown without cropping." },
  {
    id: "youtube-banner",
    platform: "YouTube",
    label: "Channel banner",
    w: 2560,
    h: 1440,
    zones: [
      { label: "Desktop", kind: "keep", shape: "rect", x: 0, y: 508, w: 2560, h: 423 },
      { label: "Safe on every device", kind: "keep", shape: "rect", x: 507, y: 508, w: 1546, h: 423 },
    ],
    note: "TVs show the whole banner, computers a strip across the middle, phones only the centre 1546 × 423.",
  },
  {
    id: "youtube-thumbnail",
    platform: "YouTube",
    label: "Video thumbnail",
    w: 1280,
    h: 720,
    zones: [{ label: "Video length", kind: "covered", shape: "rect", x: 1100, y: 630, w: 160, h: 72, approximate: true }],
    note: "Thumbnails are often seen very small: use a few big words.",
  },
  { id: "facebook-post", platform: "Facebook", label: "Link / feed image", w: 1200, h: 630, zones: [] },
  { id: "pinterest-pin", platform: "Pinterest", label: "Standard pin 2:3", w: 1000, h: 1500, zones: [] },
];

export const presetById = (id: string) => PRESETS.find((p) => p.id === id);

/** The rectangle text should stay inside: the image minus padding, inside a "keep" zone, clear of edge bands. */
export function textBox(p: Preset, padding = Math.round(Math.min(p.w, p.h) * 0.07)) {
  let x0 = 0;
  let y0 = 0;
  let x1 = p.w;
  let y1 = p.h;
  const keep = p.zones.filter((z) => z.kind === "keep" && z.shape === "rect");
  if (keep.length) {
    // The smallest keep zone is the one safe everywhere.
    const k = keep.reduce((a, b) => (a.w * a.h <= b.w * b.h ? a : b));
    x0 = k.x;
    y0 = k.y;
    x1 = k.x + k.w;
    y1 = k.y + k.h;
  }
  for (const z of p.zones) {
    if (z.kind !== "covered" || z.shape !== "rect" || z.w < p.w) continue;
    if (z.y <= 0) y0 = Math.max(y0, z.y + z.h);
    else if (z.y + z.h >= p.h) y1 = Math.min(y1, z.y);
  }
  const pad = Math.min(padding, (x1 - x0) / 6, (y1 - y0) / 6);
  return { x: x0 + pad, y: y0 + pad, w: x1 - x0 - pad * 2, h: y1 - y0 - pad * 2 };
}

/* ------------------------------------- geometry ------------------------------------- */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The part of a source image to draw so it covers a target, like CSS object-fit: cover.
 * focusX/focusY (0–100) choose which part stays when the sides or top are cut; zoom ≥ 1 crops further in.
 */
export function coverSource(srcW: number, srcH: number, dstW: number, dstH: number, focusX = 50, focusY = 50, zoom = 1): Rect {
  const scale = Math.max(dstW / srcW, dstH / srcH) * Math.max(1, zoom);
  const w = Math.min(srcW, dstW / scale);
  const h = Math.min(srcH, dstH / scale);
  const fx = Math.min(100, Math.max(0, focusX)) / 100;
  const fy = Math.min(100, Math.max(0, focusY)) / 100;
  return { x: (srcW - w) * fx, y: (srcH - h) * fy, w, h };
}

/** Where to draw a whole image so it fits inside a target, like object-fit: contain, centred. */
export function containTarget(srcW: number, srcH: number, dstW: number, dstH: number): Rect {
  const scale = Math.min(dstW / srcW, dstH / srcH);
  const w = srcW * scale;
  const h = srcH * scale;
  return { x: (dstW - w) / 2, y: (dstH - h) / 2, w, h };
}

/** Greedy word wrap with a measuring function. Words wider than the line are kept whole on their own line. */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const para of text.replace(/\r\n?/g, "\n").split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push("");
      continue;
    }
    let line = words[0];
    for (const w of words.slice(1)) {
      const next = `${line} ${w}`;
      if (measure(next) <= maxWidth) line = next;
      else {
        out.push(line);
        line = w;
      }
    }
    out.push(line);
  }
  return out;
}

/** WCAG relative luminance of a #rrggbb colour, for picking readable text. */
export function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
