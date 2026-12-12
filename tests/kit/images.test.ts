import { describe, expect, it } from "vitest";
import { kitImageDefs } from "../../data/kit/images";
import { imageTools } from "../../data/imageTools";
import { SLUG_COMPONENT } from "../../features/kit/images/slugs";
import { COMPONENTS } from "../../features/kit/images/components";
import * as fx from "../../features/kit/images/effects";
import { EFFECTS, LOOKS, defaults, runEffect } from "../../features/kit/images/registry";

/** A w×h image filled by f(x, y) → [r, g, b, a]. */
const img = (w: number, h: number, f: (x: number, y: number) => number[]): fx.Px => {
  const p = fx.px(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p.data.set(f(x, y), (y * w + x) * 4);
  return p;
};
const flat = (w: number, h: number, c: number[]) => img(w, h, () => c);
const gradient = (w = 16, h = 16) => img(w, h, (x, y) => [x * 15, y * 15, ((x + y) * 7) % 256, 255]);
const at = (p: fx.Px, x: number, y: number) => [...p.data.slice((y * p.width + x) * 4, (y * p.width + x) * 4 + 4)];
const distinct = (p: fx.Px) => new Set(Array.from({ length: p.width * p.height }, (_, i) => p.data.slice(i * 4, i * 4 + 3).join(","))).size;

describe("Image kit registry", () => {
  it("every def opens a component that exists, and every slug in the table has a page", () => {
    for (const d of kitImageDefs) {
      const name = SLUG_COMPONENT[d.slug];
      expect(name, d.slug).toBeTruthy();
      expect(COMPONENTS[name], `${d.slug} → ${name}`).toBeTypeOf("function");
    }
    for (const slug of Object.keys(SLUG_COMPONENT)) expect(kitImageDefs.some((d) => d.slug === slug), slug).toBe(true);
  });

  it("every def is on the Image hub with 2–3 sentences and 2–3 questions", () => {
    for (const d of kitImageDefs) {
      expect(imageTools.some((t) => t.slug === d.slug), d.slug).toBe(true);
      expect(d.faqs.length, d.slug).toBeGreaterThanOrEqual(2);
      expect(d.faqs.length, d.slug).toBeLessThanOrEqual(3);
      const sentences = d.heroDesc.replace(/\d\.\d/g, "0").split(/[.!?](\s|$)/).filter((s) => s && s.trim()).length;
      expect(sentences, d.slug).toBeGreaterThanOrEqual(2);
      expect(sentences, d.slug).toBeLessThanOrEqual(3);
    }
  });

  it("component loaders resolve to components", async () => {
    for (const name of ["ImageConvert", "PngToJpg", "ImageEffects", "PhotoToSketch", "FilmLooks"]) {
      const m = await COMPONENTS[name]();
      expect(m.default, name).toBeTypeOf("function");
    }
  });
});

describe("effects", () => {
  it("never change the input and keep the size and alpha", () => {
    const src = img(9, 7, (x, y) => [x * 20, y * 30, 100, 40 + x * 10]);
    const before = [...src.data];
    for (const e of EFFECTS) {
      const out = runEffect(e, src, defaults(e));
      expect([out.width, out.height], e.id).toEqual([9, 7]);
      expect(out.data.length, e.id).toBe(src.data.length);
      if (e.id !== "pixelate" && e.id !== "blur") for (let i = 3; i < out.data.length; i += 4) expect(out.data[i], e.id).toBe(src.data[i]);
    }
    expect([...src.data]).toEqual(before);
  });

  it("grayscale, sepia and invert", () => {
    const g = fx.grayscale(gradient());
    for (let i = 0; i < g.data.length; i += 4) expect(g.data[i]).toBe(g.data[i + 1]);
    expect(at(fx.grayscale(flat(1, 1, [0, 255, 0, 255])), 0, 0).slice(0, 3)).toEqual([182, 182, 182]);
    const half = fx.grayscale(flat(1, 1, [255, 0, 0, 255]), 0.5);
    expect(at(half, 0, 0)[0]).toBeGreaterThan(at(half, 0, 0)[1]);
    expect(at(fx.sepia(flat(1, 1, [255, 255, 255, 255])), 0, 0).slice(0, 3)).toEqual([255, 255, 239]);
    const src = gradient();
    expect([...fx.invert(fx.invert(src)).data]).toEqual([...src.data]);
  });

  it("threshold gives two colours; dithering keeps the average", () => {
    const src = gradient(32, 32);
    const t = fx.threshold(src, 128);
    expect(distinct(t)).toBeLessThanOrEqual(2);
    const grey = flat(40, 40, [64, 64, 64, 255]);
    expect(distinct(fx.threshold(grey, 128))).toBe(1);
    const d = fx.threshold(grey, 128, true);
    let white = 0;
    for (let i = 0; i < d.data.length; i += 4) if (d.data[i] === 255) white++;
    expect(white / 1600).toBeGreaterThan(0.18);
    expect(white / 1600).toBeLessThan(0.32);
    expect(at(fx.threshold(flat(1, 1, [255, 255, 255, 255]), 128, false, "#000000", "#ff0000"), 0, 0).slice(0, 3)).toEqual([255, 0, 0]);
  });

  it("posterize, solarize and gamma", () => {
    const p = fx.posterize(img(256, 1, (x) => [x, x, x, 255]), 4);
    expect(new Set(Array.from({ length: 256 }, (_, x) => p.data[x * 4]))).toEqual(new Set([0, 85, 170, 255]));
    expect(at(fx.solarize(flat(1, 1, [200, 50, 129, 255]), 128), 0, 0).slice(0, 3)).toEqual([55, 50, 126]);
    const src = gradient();
    expect([...fx.gamma(src, 1).data]).toEqual([...src.data]);
    const mid = flat(1, 1, [128, 128, 128, 255]);
    expect(at(fx.gamma(mid, 2), 0, 0)[0]).toBeGreaterThan(128);
    expect(at(fx.gamma(mid, 0.5), 0, 0)[0]).toBeLessThan(128);
    expect(at(fx.gamma(flat(1, 1, [255, 0, 0, 255]), 2.5), 0, 0).slice(0, 3)).toEqual([255, 0, 0]);
  });

  it("colour helpers round-trip", () => {
    expect(fx.hexRgb("#abc")).toEqual([170, 187, 204]);
    expect(fx.hexRgb("1e3a8a")).toEqual([30, 58, 138]);
    expect(fx.hexRgb("nope")).toEqual([0, 0, 0]);
    for (const c of [[255, 0, 0], [12, 200, 90], [128, 128, 128], [3, 7, 250]] as [number, number, number][]) {
      const back = fx.hslToRgb(...fx.rgbToHsl(...c));
      back.forEach((v, i) => expect(Math.abs(v - c[i])).toBeLessThanOrEqual(1));
    }
  });

  it("hue shift, colorize and duotone", () => {
    const red = flat(1, 1, [255, 0, 0, 255]);
    expect(at(fx.hueShift(red, 120), 0, 0).slice(0, 3)).toEqual([0, 255, 0]);
    expect(at(fx.hueShift(red, 360), 0, 0).slice(0, 3)).toEqual([255, 0, 0]);
    expect(at(fx.hueShift(red, 0, 0), 0, 0)[0]).toBe(at(fx.hueShift(red, 0, 0), 0, 0)[1]);
    const c = fx.colorize(gradient(), "#2563eb");
    const [h] = fx.rgbToHsl(...(at(c, 8, 8).slice(0, 3) as [number, number, number]));
    expect(Math.abs(h - fx.rgbToHsl(37, 99, 235)[0])).toBeLessThan(3);
    expect(at(fx.duotone(flat(1, 1, [0, 0, 0, 255]), "#102030", "#f0e0d0"), 0, 0).slice(0, 3)).toEqual([16, 32, 48]);
    expect(at(fx.duotone(flat(1, 1, [255, 255, 255, 255]), "#102030", "#f0e0d0"), 0, 0).slice(0, 3)).toEqual([240, 224, 208]);
  });

  it("blur keeps flat areas and softens edges; sharpen does the opposite", () => {
    const f = flat(20, 20, [90, 120, 150, 255]);
    expect([...fx.blur(f, 6).data]).toEqual([...f.data]);
    expect([...fx.sharpen(f, 150, 2).data]).toEqual([...f.data]);
    const edge = img(40, 10, (x) => (x < 20 ? [0, 0, 0, 255] : [255, 255, 255, 255]));
    const b = fx.blur(edge, 6);
    expect(at(b, 19, 5)[0]).toBeGreaterThan(30);
    expect(at(b, 20, 5)[0]).toBeLessThan(225);
    expect(at(b, 0, 5)[0]).toBe(0);
    const soft = img(40, 10, (x) => [100 + x, 100 + x, 100 + x, 255]);
    const step = img(40, 10, (x) => (x < 20 ? [100, 100, 100, 255] : [150, 150, 150, 255]));
    const s = fx.sharpen(step, 150, 1.5);
    expect(at(s, 19, 5)[0]).toBeLessThan(100);
    expect(at(s, 20, 5)[0]).toBeGreaterThan(150);
    expect(at(fx.blur(soft, 0), 3, 3)).toEqual(at(soft, 3, 3));
  });

  it("edges, emboss and sketch leave flat areas plain", () => {
    const f = flat(10, 10, [80, 160, 40, 255]);
    expect(at(fx.edges(f, 100, true), 5, 5).slice(0, 3)).toEqual([255, 255, 255]);
    expect(at(fx.edges(f, 100, false), 5, 5).slice(0, 3)).toEqual([0, 0, 0]);
    expect(at(fx.emboss(f), 5, 5).slice(0, 3)).toEqual([128, 128, 128]);
    expect(at(fx.sketch(f), 5, 5).slice(0, 3)).toEqual([255, 255, 255]);
    const line = img(20, 20, (x) => (x === 10 ? [0, 0, 0, 255] : [255, 255, 255, 255]));
    expect(at(fx.edges(line, 100, true), 9, 10)[0]).toBeLessThan(100);
    expect(at(fx.sketch(line, 3), 10, 10)[0]).toBeLessThan(200);
  });

  it("grain is repeatable; vignette darkens corners only", () => {
    const g = gradient(24, 24);
    expect([...fx.grain(g, 40, 1, true, 3).data]).toEqual([...fx.grain(g, 40, 1, true, 3).data]);
    expect([...fx.grain(g, 40, 1, true, 3).data]).not.toEqual([...g.data]);
    expect([...fx.grain(g, 0).data]).toEqual([...g.data]);
    const v = fx.vignette(flat(41, 41, [200, 200, 200, 255]), 100, 40);
    expect(at(v, 20, 20)[0]).toBe(200);
    expect(at(v, 0, 0)[0]).toBeLessThan(20);
  });

  it("pixelate makes uniform blocks; halftone of white is plain paper", () => {
    const p = fx.pixelate(gradient(16, 16), 8);
    expect(at(p, 0, 0)).toEqual(at(p, 7, 7));
    expect(at(p, 0, 0)).not.toEqual(at(p, 8, 8));
    expect(distinct(p)).toBe(4);
    const h = fx.halftone(flat(30, 30, [255, 255, 255, 255]), 10, 45, "#000000", "#fefefe");
    expect(distinct(h)).toBe(1);
    expect(at(h, 5, 5).slice(0, 3)).toEqual([254, 254, 254]);
    const dark = fx.halftone(flat(30, 30, [0, 0, 0, 255]), 10, 0, "#000000", "#ffffff");
    let ink = 0;
    for (let i = 0; i < dark.data.length; i += 4) if (dark.data[i] < 128) ink++;
    expect(ink / 900).toBeGreaterThan(0.9);
  });

  it("preview scaling shrinks pixel-sized settings", () => {
    const e = EFFECTS.find((x) => x.id === "pixelate")!;
    const src = gradient(16, 16);
    expect([...runEffect(e, src, { block: 8, levels: 0 }, 0.5).data]).toEqual([...fx.pixelate(src, 4).data]);
  });

  it("every film look returns a same-size image", () => {
    const src = gradient(12, 8);
    for (const l of LOOKS) {
      const out = l.apply(src);
      expect([out.width, out.height], l.id).toEqual([12, 8]);
      expect([...out.data], l.id).not.toEqual([...src.data]);
    }
  });
});

import * as geo from "../../features/kit/images/geometry";
import { dragRect } from "../../features/kit/images/components/ImageCrop";

describe("geometry", () => {
  it("parses ratios and crops to them", () => {
    expect(geo.parseRatio("16:9")).toBeCloseTo(16 / 9);
    expect(geo.parseRatio("4x5")).toBeCloseTo(0.8);
    expect(geo.parseRatio("1.91")).toBeCloseTo(1.91);
    expect(geo.parseRatio("0:4")).toBeNull();
    expect(geo.parseRatio("abc")).toBeNull();
    expect(geo.ratioCrop(1200, 800, 1)).toEqual({ x: 200, y: 0, w: 800, h: 800 });
    expect(geo.ratioCrop(1200, 800, 16 / 9)).toEqual({ x: 0, y: 63, w: 1200, h: 675 });
    expect(geo.ratioCrop(1200, 800, 1, 0, 0)).toEqual({ x: 0, y: 0, w: 800, h: 800 });
    expect(geo.ratioCrop(1200, 800, 1, 1, 1).x).toBe(400);
  });

  it("rotated and straightened sizes", () => {
    expect(geo.rotatedSize(400, 200, 90)).toEqual([200, 400]);
    expect(geo.rotatedSize(400, 200, 180)).toEqual([400, 200]);
    const [w, h] = geo.rotatedSize(100, 100, 45);
    expect(w).toBe(141);
    expect(h).toBe(141);
    expect(geo.straightenSize(400, 300, 0)).toEqual([400, 300]);
    const [sw, sh] = geo.straightenSize(400, 300, 5);
    expect(sw / sh).toBeCloseTo(4 / 3, 1);
    expect(sw).toBeLessThan(400);
    expect(sw).toBeGreaterThan(330);
    expect(geo.straightenSize(400, 300, -5)).toEqual(geo.straightenSize(400, 300, 5));
  });

  it("splits into tiles that cover every pixel exactly once", () => {
    const t = geo.splitGrid(1001, 500, 2, 3);
    expect(t).toHaveLength(6);
    expect(t.filter((x) => x.row === 1).reduce((s, x) => s + x.w, 0)).toBe(1001);
    expect(t.filter((x) => x.col === 1).reduce((s, x) => s + x.h, 0)).toBe(500);
    expect(t[0]).toMatchObject({ row: 1, col: 1, x: 0, y: 0, w: 334, h: 250 });
    expect(t[5]).toMatchObject({ row: 2, col: 3, x: 668, y: 250, w: 333 });
    expect(geo.splitGrid(3, 3, 10, 10)).toHaveLength(9);
  });

  it("combines side by side, stacked and in a grid", () => {
    const sizes: [number, number][] = [[400, 200], [100, 100]];
    const row = geo.combineLayout(sizes, { direction: "horizontal", gap: 10, padding: 5, match: true, align: "center", columns: 2 });
    expect(row.items[1]).toMatchObject({ x: 415, y: 5, w: 200, h: 200 });
    expect([row.width, row.height]).toEqual([5 + 400 + 10 + 200 + 5, 210]);
    const col = geo.combineLayout(sizes, { direction: "vertical", gap: 0, padding: 0, match: false, align: "center", columns: 2 });
    expect([col.width, col.height]).toEqual([400, 300]);
    expect(col.items[1]).toMatchObject({ x: 150, y: 200, w: 100, h: 100 });
    const grid = geo.combineLayout([[100, 100], [100, 100], [100, 100]], { direction: "grid", gap: 4, padding: 0, match: true, align: "center", columns: 2 });
    expect([grid.width, grid.height]).toEqual([204, 204]);
    expect(grid.items[2]).toMatchObject({ x: 0, y: 104 });
    expect(geo.combineLayout([], { direction: "grid", gap: 0, padding: 0, match: true, align: "center", columns: 2 }).items).toEqual([]);
  });

  it("contact sheet cells fit images without cropping", () => {
    const l = geo.contactLayout([[800, 400], [300, 600]], { columns: 2, cell: 200, cellRatio: 1, gap: 10, margin: 20, caption: 30, title: 40 });
    expect([l.width, l.height]).toEqual([20 * 2 + 200 * 2 + 10, 20 * 2 + 40 + 230]);
    expect(l.cells[0].image).toEqual({ x: 20, y: 110, w: 200, h: 100 });
    expect(l.cells[1].image).toEqual({ x: 280, y: 60, w: 100, h: 200 });
  });

  it("packs sprites without overlaps", () => {
    const sizes: [number, number][] = [[32, 32], [64, 16], [16, 64], [32, 32], [10, 10], [48, 20]];
    for (const layout of ["packed", "row", "column", "grid"] as const) {
      const s = geo.packSprites(sizes, layout, 2);
      expect(s.frames.map((f) => f.index)).toEqual([0, 1, 2, 3, 4, 5]);
      for (const f of s.frames) {
        expect([f.w, f.h]).toEqual(sizes[f.index]);
        expect(f.x + f.w).toBeLessThanOrEqual(s.width);
        expect(f.y + f.h).toBeLessThanOrEqual(s.height);
      }
      for (const a of s.frames) for (const b of s.frames) {
        if (a === b) continue;
        const apart = a.x + a.w + 2 <= b.x || b.x + b.w + 2 <= a.x || a.y + a.h + 2 <= b.y || b.y + b.h + 2 <= a.y;
        expect(apart, `${layout} ${a.index}/${b.index}`).toBe(true);
      }
    }
    expect(geo.packSprites(sizes, "row", 0).width).toBe(32 + 64 + 16 + 32 + 10 + 48);
  });

  it("sprite names, CSS and JSON", () => {
    expect(geo.cssName("Icon Home@2x.PNG")).toBe("icon-home-2x");
    expect(geo.cssName("3d.png")).toBe("_3d");
    expect(geo.uniqueNames(["a", "b", "a", "a"])).toEqual(["a", "b", "a-2", "a-3"]);
    const frames = [{ index: 0, x: 0, y: 0, w: 32, h: 32 }, { index: 1, x: 34, y: 0, w: 16, h: 16 }];
    const css = geo.spriteCss(["home", "user"], frames, { width: 50, height: 32 }, "icon", "sprites.png", false);
    expect(css).toContain(".icon-user {\n  width: 16px;\n  height: 16px;\n  background-position: -34px 0;");
    const retina = geo.spriteCss(["home", "user"], frames, { width: 50, height: 32 }, "icon", "sprites.png", true);
    expect(retina).toContain("background-size: 25px 16px;");
    expect(retina).toContain("background-position: -17px 0;");
    const json = JSON.parse(geo.spriteJson(["home", "user"], ["home.png", "user.png"], frames, { width: 50, height: 32 }, "sprites.png"));
    expect(json.frames["user.png"].frame).toEqual({ x: 34, y: 0, w: 16, h: 16 });
    expect(json.meta.size).toEqual({ w: 50, h: 32 });
  });

  it("crop box dragging stays inside and keeps the ratio", () => {
    const start = { x: 100, y: 100, w: 200, h: 100 };
    expect(dragRect(start, "move", 5000, 5000, 1000, 800, null)).toEqual({ x: 800, y: 700, w: 200, h: 100 });
    expect(dragRect(start, "se", 50, 999, 1000, 800, null)).toEqual({ x: 100, y: 100, w: 250, h: 700 });
    const r = dragRect(start, "se", 100, 0, 1000, 800, 2);
    expect(r).toEqual({ x: 100, y: 100, w: 300, h: 150 });
    const nw = dragRect(start, "nw", -50, 0, 1000, 800, 2);
    expect(nw.x + nw.w).toBe(300);
    expect(nw.y + nw.h).toBe(200);
    expect(nw.w / nw.h).toBeCloseTo(2);
    const big = dragRect(start, "se", 5000, 0, 1000, 800, 2);
    expect(big.x + big.w).toBeLessThanOrEqual(1000);
    expect(big.y + big.h).toBeLessThanOrEqual(800);
    expect(big.w / big.h).toBeCloseTo(2, 1);
  });
});

import * as key from "../../features/kit/images/keying";

describe("keying", () => {
  // A white square with a blue ring; inside the ring is white too (like the inside of a letter).
  const logo = () => img(21, 21, (x, y) => {
    const d = Math.hypot(x - 10, y - 10);
    return d >= 5 && d <= 7 ? [30, 60, 220, 255] : [255, 255, 255, 255];
  });
  const alpha = (p: fx.Px, x: number, y: number) => p.data[(y * p.width + x) * 4 + 3];

  it("finds the border colour and measures colour distance", () => {
    expect(key.borderColor(logo())).toBe("#ffffff");
    expect(key.colorDistance(10, 20, 30, 10, 20, 30)).toBe(0);
    expect(key.colorDistance(0, 0, 0, 255, 255, 255)).toBeCloseTo(100, 0);
  });

  it("removes only the outside background in edges mode, everything in all mode", () => {
    const o = { color: "#ffffff", tolerance: 10, softness: 0, mode: "edges" as const, defringe: false };
    const edges = key.removeColor(logo(), o);
    expect(alpha(edges, 0, 0)).toBe(0);
    expect(alpha(edges, 10, 10)).toBe(255); // white inside the ring stays
    expect(alpha(edges, 10, 4)).toBe(255); // the ring stays
    const all = key.removeColor(logo(), { ...o, mode: "all" });
    expect(alpha(all, 10, 10)).toBe(0);
    expect(alpha(all, 10, 4)).toBe(255);
  });

  it("soft edges give partial transparency and defringe removes the tint", () => {
    const grey = flat(3, 3, [230, 230, 230, 255]);
    const d = key.colorDistance(230, 230, 230, 255, 255, 255);
    const soft = key.removeColor(grey, { color: "#ffffff", tolerance: d - 2, softness: 4, mode: "all", defringe: true });
    const a = alpha(soft, 1, 1);
    expect(a).toBeGreaterThan(80);
    expect(a).toBeLessThan(180);
    expect(soft.data[4]).toBeLessThan(230);
  });

  it("chroma key removes the screen, keeps the subject and kills spill", () => {
    const shot = img(10, 1, (x) => (x < 5 ? [20, 180, 40, 255] : [200, 150, 120, 255]));
    const k = key.chromaKey(shot, { color: "#14b428", tolerance: 30, softness: 10, spill: 100 });
    expect(alpha(k, 0, 0)).toBe(0);
    expect(alpha(k, 9, 0)).toBe(255);
    const spill = key.chromaKey(flat(1, 1, [150, 190, 140, 255]), { color: "#00b140", tolerance: 5, softness: 5, spill: 100 });
    expect(spill.data[1]).toBeLessThanOrEqual(150);
  });

  it("Otsu splits ink from paper and the ink is lifted", () => {
    const sig = img(20, 20, (x, y) => (y === 10 && x > 2 && x < 17 ? [20, 30, 120, 255] : [240, 238, 230, 255]));
    const t = key.otsu(sig);
    expect(t).toBeGreaterThan(50);
    expect(t).toBeLessThan(235);
    const ink = key.extractInk(sig, { threshold: t, softness: 10, ink: "#000000", smooth: 0 });
    expect(alpha(ink, 5, 10)).toBe(255);
    expect(alpha(ink, 5, 2)).toBe(0);
    expect(ink.data[(10 * 20 + 5) * 4]).toBe(0);
    const b = key.opaqueBounds(ink, 1)!;
    expect(b).toEqual({ x: 2, y: 9, w: 16, h: 3 });
    expect(key.cropPx(ink, b).width).toBe(16);
    expect(key.opaqueBounds(flat(4, 4, [0, 0, 0, 0]))).toBeNull();
  });
});

describe("ascii art", async () => {
  const { toAscii, asciiHtml, CHARSETS } = await import("../../features/kit/images/ascii");
  it("maps dark to the first character and light to the last, and inverts", () => {
    const half = img(20, 20, (x) => (x < 10 ? [0, 0, 0, 255] : [255, 255, 255, 255]));
    const r = toAscii(half, 2, " #", false, 1);
    expect(r.lines).toEqual([" #", " #"]);
    expect(toAscii(half, 2, " #", true, 1).lines[0]).toBe("#");
  });
  it("keeps the picture's shape: rows follow the character aspect", () => {
    const r = toAscii(flat(100, 50, [128, 128, 128, 255]), 50, CHARSETS.standard.chars, false, 0.5);
    expect(r.lines.length).toBe(13);
    expect(r.lines[0].length).toBe(50);
    expect(r.colors[0][0]).toBe("#808080");
  });
  it("treats transparent pixels as the page background", () => {
    const clear = flat(10, 10, [0, 0, 0, 0]);
    expect(toAscii(clear, 1, " #", false, 1).lines[0]).toBe(" ");
    expect(toAscii(clear, 1, " #", true, 1).lines[0]).toBe("");
  });
  it("escapes HTML and groups runs of one colour", () => {
    const html = asciiHtml({ lines: ["<&>"], colors: [["#ffffff", "#ffffff", "#000000"]] });
    expect(html).toContain('<span style="color:#ffffff">&lt;&amp;</span><span style="color:#000000">&gt;</span>');
  });
});

describe("gif helpers", async () => {
  const { frameOrder, gifSize, fitRect, repeatValue, safeDelay } = await import("../../features/kit/images/gif");
  it("orders frames, with boomerang not repeating the ends", () => {
    expect(frameOrder(4, false)).toEqual([0, 1, 2, 3]);
    expect(frameOrder(4, true)).toEqual([0, 1, 2, 3, 2, 1]);
    expect(frameOrder(3, false, true)).toEqual([2, 1, 0]);
    expect(frameOrder(2, true)).toEqual([0, 1]);
  });
  it("sizes and fits frames", () => {
    expect(gifSize([2000, 1000], 480)).toEqual([480, 240]);
    expect(gifSize([100, 50], 480)).toEqual([100, 50]);
    expect(fitRect(200, 100, 100, 100, "contain")).toEqual({ x: 0, y: 25, w: 100, h: 50 });
    expect(fitRect(200, 100, 100, 100, "cover")).toEqual({ x: -50, y: 0, w: 200, h: 100 });
  });
  it("maps loops and delays to what GIF players expect", () => {
    expect([repeatValue(0), repeatValue(1), repeatValue(3)]).toEqual([0, -1, 2]);
    expect([safeDelay(5), safeDelay(104), safeDelay(500)]).toEqual([20, 100, 500]);
  });
  it("encodes a real GIF with gifenc", async () => {
    const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
    const enc = GIFEncoder();
    for (const c of [[255, 0, 0, 255], [0, 0, 255, 255]]) {
      const f = flat(8, 8, c);
      const pal = quantize(f.data, 16);
      enc.writeFrame(applyPalette(f.data, pal), 8, 8, { palette: pal, delay: 100, repeat: 0 });
    }
    enc.finish();
    const b = enc.bytes();
    expect(String.fromCharCode(...b.slice(0, 6))).toBe("GIF89a");
    expect(b[b.length - 1]).toBe(0x3b);
    expect(String.fromCharCode(...b)).toContain("NETSCAPE2.0");
  });
});

describe("compare", async () => {
  const { diffPx, changedBounds } = await import("../../features/kit/images/compare");
  it("counts changed pixels with a tolerance and finds their box", () => {
    const a = flat(10, 10, [100, 100, 100, 255]);
    const b = img(10, 10, (x, y) => (x >= 2 && x < 5 && y === 7 ? [200, 100, 100, 255] : x === 9 && y === 9 ? [103, 100, 100, 255] : [100, 100, 100, 255]));
    expect(diffPx(a, b, 0).changed).toBe(4);
    const r = diffPx(a, b, 5);
    expect(r.changed).toBe(3);
    expect(r.maxDelta).toBe(100);
    expect(at(r.image, 2, 7)).toEqual([255, 0, 80, 255]);
    expect(changedBounds(a, b, 5)).toEqual({ x: 2, y: 7, w: 3, h: 1 });
    expect(changedBounds(a, a, 0)).toBeNull();
    expect(() => diffPx(a, flat(5, 5, [0, 0, 0, 255]))).toThrow();
  });
});

describe("dimensions", async () => {
  const { ratioLabel, megapixels, printSize, orientation, csvCell } = await import("../../features/kit/images/dims");
  it("names ratios exactly or by the nearest common one", () => {
    expect(ratioLabel(1920, 1080)).toBe("16:9");
    expect(ratioLabel(4032, 3024)).toBe("4:3");
    expect(ratioLabel(1200, 630)).toBe("≈ 1.91:1");
    expect(ratioLabel(1080, 1350)).toBe("4:5");
    expect(ratioLabel(1366, 768)).toBe("≈ 16:9");
    expect(ratioLabel(1000, 123)).toBe("8.13:1");
    expect(ratioLabel(0, 10)).toBe("–");
  });
  it("works out megapixels, print size and orientation", () => {
    expect(megapixels(4032, 3024)).toBe(12.19);
    expect(printSize(3000, 2400, 300)).toEqual({ in: [10, 8], cm: [25.4, 20.3] });
    expect([orientation(2, 2), orientation(3, 2), orientation(2, 3)]).toEqual(["Square", "Landscape", "Portrait"]);
  });
  it("writes safe CSV cells", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("=cmd()")).toBe("'=cmd()");
    expect(csvCell(-5)).toBe("-5");
  });
});

describe("placeholder", async () => {
  const { placeholderSvg, svgDataUri, autoFontSize, PLACEHOLDER_DEFAULTS } = await import("../../features/kit/images/placeholder");
  it("draws the size by default and escapes custom text", () => {
    const svg = placeholderSvg({ ...PLACEHOLDER_DEFAULTS, width: 300, height: 200 });
    expect(svg).toContain('width="300" height="200"');
    expect(svg).toContain("300 × 200");
    const custom = placeholderSvg({ ...PLACEHOLDER_DEFAULTS, text: "<b>Hi</b>\nthere", background: "nope" });
    expect(custom).toContain("&lt;b&gt;Hi&lt;/b&gt;");
    expect(custom.match(/<tspan/g)?.length).toBe(2);
    expect(custom).toContain('fill="#cccccc"');
  });
  it("fits automatic text and makes a usable data URI", () => {
    expect(autoFontSize("300 × 200", 300, 200)).toBeLessThanOrEqual(80);
    expect(autoFontSize("A", 100, 100)).toBe(40);
    const uri = svgDataUri(placeholderSvg(PLACEHOLDER_DEFAULTS));
    expect(uri.startsWith("data:image/svg+xml,")).toBe(true);
    expect(uri).not.toMatch(/[<>#"]/);
    expect(decodeURIComponent(uri.slice(19))).toBe(placeholderSvg(PLACEHOLDER_DEFAULTS));
  });
});

describe("app icons", async () => {
  const a = await import("../../features/kit/images/appicons");
  it("lists every iOS icon with a valid Contents.json", () => {
    const json = JSON.parse(a.iosContentsJson());
    expect(json.images).toHaveLength(a.IOS_ICONS.length);
    expect(json.images.find((i: { idiom: string }) => i.idiom === "ios-marketing")).toMatchObject({ filename: "icon-1024.png", size: "1024x1024", scale: "1x" });
    expect(json.images.find((i: { size: string }) => i.size === "83.5x83.5")).toMatchObject({ filename: "icon-167.png", scale: "2x" });
    expect(new Set(a.IOS_ICONS.map(a.iosPixels))).toEqual(new Set([20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024]));
  });
  it("has Android densities at 48dp and 108dp, and adaptive XML", () => {
    expect(a.ANDROID_DENSITIES.map((d) => d.launcher / 48)).toEqual([1, 1.5, 2, 3, 4]);
    expect(a.ANDROID_DENSITIES.every((d) => d.foreground / d.launcher === 108 / 48)).toBe(true);
    expect(a.ADAPTIVE_XML).toContain("@mipmap/ic_launcher_foreground");
    expect(a.backgroundXml("#2563eb")).toContain('<color name="ic_launcher_background">#2563EB</color>');
  });
  it("lists web icons with maskable purpose", () => {
    const m = JSON.parse(a.pwaManifestIcons());
    expect(m.icons).toHaveLength(4);
    expect(m.icons.filter((i: { purpose?: string }) => i.purpose === "maskable")).toHaveLength(2);
  });
});
