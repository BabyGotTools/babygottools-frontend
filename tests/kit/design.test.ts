import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import {
  parseColor,
  tryColor,
  toHex,
  rgbString,
  hslString,
  oklchString,
  labString,
  toOklch,
  toCmyk,
  toHsv,
  toHwb,
  fromHsv,
  nearestNamed,
  contrastRatio,
  wcag,
  ratioText,
  fixContrast,
  simulateCvd,
  simulateCvdPixels,
  harmony,
  colorScale,
  tintsAndShades,
  deltaE,
  luminance,
  toPx,
  fromPx,
  viewportPx,
  clampFor,
  typeScale,
  tokens,
  spacingScale,
  snap,
  numbersIn,
  PHI,
  boxShadow,
  radiusShorthand,
  glassCss,
  neuTones,
  neumorphismCss,
  buttonCss,
  neoBrutalCss,
  textShadow,
  blobRadius,
  parseStops,
  gradientCss,
  meshPoints,
  meshCss,
  patternCss,
  PATTERN_LABELS,
  type PatternKind,
  svgDataUri,
  noiseSvg,
  wallpaperSvg,
  readFont,
  weightName,
  googleFontsUrl,
  cleanFamily,
  PAIRINGS,
  parseSvg,
  serialize,
  roundNum,
  minifyPath,
  optimizeSvg,
  DEFAULT_OPTIMIZE,
  SAMPLE_SVG,
  inspectSvg,
  withSize,
} from "@/features/kit/design/engines";
import { previewDoc } from "@/features/kit/workspaces/previewDoc";
import { SPECS } from "@/features/kit/design/specs";
import { COMPONENTS } from "@/features/kit/design/components";
import { kitDesignDefs } from "@/data/kit/design";
import { devTools } from "@/data/devTools";
import { textTools } from "@/data/textTools";
import { imageTools } from "@/data/imageTools";
import { utilityTools } from "@/data/utilityTools";
import { PDF_TOOLS } from "@/data/pdfTools";
import { asResult, defaultOptions, defaultValues, type FormToolSpec, type TextToolSpec } from "@/features/kit/types";

/** Run a text spec on an input with its default options plus overrides. */
export async function runText(slug: string, input: string, over: Record<string, string | number | boolean> = {}, second = "") {
  const spec = SPECS[slug] as TextToolSpec;
  return asResult(await spec.run(input, { ...defaultOptions(spec.options ?? []), ...over }, second));
}

/** Run a form spec with its defaults plus overrides. */
export async function runForm(slug: string, over: Record<string, string | number | boolean> = {}) {
  const spec = SPECS[slug] as FormToolSpec;
  return spec.compute({ ...defaultValues(spec.fields), __seed: 0, __tick: 0, ...over });
}

const rgb = (r: number, g: number, b: number, a = 1) => ({ r, g, b, a });

describe("kit design registry", () => {
  it("every kit design tool has a spec, and every spec a tool", () => {
    expect(new Set(kitDesignDefs.map((d) => d.slug))).toEqual(new Set(Object.keys(SPECS)));
  });

  it("kit tools reach the developer registry (Design filter) with a kit marker", () => {
    for (const d of kitDesignDefs) {
      const t = devTools.find((x) => x.slug === d.slug);
      expect(t?.kit, d.slug).toBe("design");
      expect(t?.category, d.slug).toBe("design");
    }
  });

  it("slugs are unique across every registry", () => {
    const all = [...devTools, ...textTools, ...imageTools, ...utilityTools, ...PDF_TOOLS].map((t) => t.slug);
    expect(all.length).toBe(new Set(all).size);
  });

  it("merged JellyKit pages are not built twice", () => {
    const slugs = new Set(kitDesignDefs.map((d) => d.slug));
    for (const merged of ["responsive-font-calculator", "pattern-generator", "noise-texture-generator", "svg-tools"]) expect(slugs.has(merged), merged).toBe(false);
  });

  it("every def has 2–3 sentences of description and at least two FAQs", () => {
    for (const d of kitDesignDefs) {
      expect(d.faqs.length, d.slug).toBeGreaterThanOrEqual(2);
      expect(d.heroDesc.split(/[.!?](\s|$)/).filter((s) => s && s.trim()).length, d.slug).toBeGreaterThanOrEqual(2);
    }
  });

  it("every text spec runs its sample without an error", async () => {
    for (const [slug, spec] of Object.entries(SPECS)) {
      if (spec.kind !== "text") continue;
      const r = await runText(slug, spec.sample ?? "", {}, (spec as TextToolSpec).second?.sample ?? "");
      expect(r.error, `${slug}: ${r.note}`).toBeFalsy();
    }
  });

  it("every form computes its defaults without an error", async () => {
    for (const [slug, spec] of Object.entries(SPECS)) {
      if (spec.kind !== "form") continue;
      const r = await runForm(slug);
      expect(r.error, `${slug}: ${r.note}`).toBeFalsy();
    }
  });

  it("every component spec names an existing component", () => {
    for (const spec of Object.values(SPECS)) if (spec.kind === "component") expect(COMPONENTS[spec.component]).toBeTypeOf("function");
  });
});

describe("preview document", () => {
  it("carries a strict CSP and no scripts", () => {
    const d = previewDoc({ html: "<div class=x></div>", css: ".x{color:red}" });
    expect(d).toContain("default-src 'none'");
    expect(d).toContain("style-src 'unsafe-inline'");
    expect(d).not.toMatch(/<script/i);
  });
  it("can't be broken out of by generated CSS", () => {
    const d = previewDoc({ html: "", css: "a{}</style><script>alert(1)</script>" });
    expect(d).not.toContain("</style><script>");
  });
  it("allows only https font stylesheets, and Google's font host with them", () => {
    const d = previewDoc({ html: "", css: "", fonts: ["https://fonts.googleapis.com/css2?family=Inter", "http://evil.test/x.css", "javascript:alert(1)"] });
    expect(d).toContain('href="https://fonts.googleapis.com/css2?family=Inter"');
    expect(d).toContain("font-src data: https://fonts.gstatic.com");
    expect(d).not.toContain("evil.test");
    expect(d).not.toContain("javascript:");
  });
});

describe("colour parsing", () => {
  it("reads hex in 3, 4, 6 and 8 digits, with or without #", () => {
    expect(parseColor("#f00")).toEqual(rgb(255, 0, 0));
    expect(parseColor("3B82F6")).toEqual(rgb(59, 130, 246));
    expect(parseColor("#f008").a).toBeCloseTo(0.533, 2);
    expect(parseColor("#3b82f680").a).toBeCloseTo(0.502, 2);
  });
  it("reads rgb() and hsl() in comma and space syntax, with alpha", () => {
    expect(parseColor("rgb(59, 130, 246)")).toEqual(rgb(59, 130, 246));
    expect(parseColor("rgb(59 130 246 / 50%)")).toEqual(rgb(59, 130, 246, 0.5));
    expect(parseColor("rgba(100%, 0%, 0%, .25)")).toEqual(rgb(255, 0, 0, 0.25));
    expect(toHex(parseColor("hsl(120 100% 25%)"))).toBe("#008000");
    expect(toHex(parseColor("hsla(0, 100%, 50%, 1)"))).toBe("#ff0000");
    expect(toHex(parseColor("hsl(0.5turn 100% 50%)"))).toBe("#00ffff");
  });
  it("reads names, transparent, hwb, oklch, oklab, lab and lch", () => {
    expect(toHex(parseColor("RebeccaPurple"))).toBe("#663399");
    expect(parseColor("transparent").a).toBe(0);
    expect(toHex(parseColor("hwb(0 0% 0%)"))).toBe("#ff0000");
    expect(toHex(parseColor("oklch(62.8% 0.2577 29.23)"))).toBe("#ff0000");
    expect(toHex(parseColor("oklab(1 0 0)"))).toBe("#ffffff");
    expect(toHex(parseColor("lab(54.29% 80.82 69.91)"))).toBe("#ff0000");
    expect(toHex(parseColor("lch(100% 0 0)"))).toBe("#ffffff");
  });
  it("brings out-of-gamut OKLCH back into sRGB without changing the hue much", () => {
    const c = parseColor("oklch(70% 0.4 150)");
    expect([c.r, c.g, c.b].every((v) => v >= 0 && v <= 255)).toBe(true);
    expect(Math.abs(toOklch(c)[2] - 150)).toBeLessThan(3);
  });
  it("explains what's wrong with bad input", () => {
    expect(() => parseColor("")).toThrow(/Enter a colour/);
    expect(() => parseColor("#12345")).toThrow(/3, 4, 6 or 8/);
    expect(() => parseColor("rgb(1, 2)")).toThrow(/couldn't be read/);
    expect(() => parseColor("bluish")).toThrow(/recognises/);
    expect(tryColor("nope")).toBeNull();
  });
});

describe("colour formats", () => {
  const blue = parseColor("#3b82f6");
  it("writes every format", () => {
    expect(rgbString(blue)).toBe("rgb(59 130 246)");
    expect(hslString(blue)).toBe("hsl(217.2 91.2% 59.8%)");
    expect(oklchString(blue)).toMatch(/^oklch\(62\.\d+% 0\.18\d+ 259\.\d+\)$/);
    expect(labString(rgb(255, 255, 255))).toBe("lab(100% 0 0)");
    expect(toCmyk(rgb(255, 0, 0))).toEqual([0, 100, 100, 0]);
    expect(toCmyk(rgb(0, 0, 0))).toEqual([0, 0, 0, 100]);
  });
  it("round-trips HSV and HWB", () => {
    const [h, s, v] = toHsv(blue);
    expect(toHex(fromHsv(h, s, v))).toBe("#3b82f6");
    expect(toHwb(rgb(128, 128, 128))[0]).toBe(0);
  });
  it("names the nearest CSS colour", () => {
    expect(nearestNamed(rgb(255, 99, 71))).toEqual({ name: "tomato", exact: true });
    expect(nearestNamed(rgb(250, 100, 70)).name).toBe("tomato");
  });
});

describe("contrast", () => {
  it("matches the WCAG reference values", () => {
    expect(contrastRatio(rgb(0, 0, 0), rgb(255, 255, 255))).toBeCloseTo(21, 5);
    expect(contrastRatio(rgb(255, 255, 255), rgb(255, 255, 255))).toBeCloseTo(1, 5);
    expect(wcag(parseColor("#767676"), rgb(255, 255, 255)).normalAA).toBe(true);
    expect(wcag(parseColor("#777777"), rgb(255, 255, 255)).normalAA).toBe(false);
  });
  it("never rounds a failing ratio up to a passing one", () => {
    expect(ratioText(4.4999)).toBe("4.49:1");
    expect(ratioText(21)).toBe("21.00:1");
  });
  it("composites translucent text over the background", () => {
    expect(contrastRatio(rgb(0, 0, 0, 0), rgb(255, 255, 255))).toBeCloseTo(1, 5);
    expect(contrastRatio(rgb(0, 0, 0, 0.5), rgb(255, 255, 255))).toBeLessThan(5);
  });
  it("finds the nearest passing colour, keeping the hue", () => {
    const bg = rgb(255, 255, 255);
    const fixed = fixContrast(parseColor("#3b82f6"), bg, 4.5)!;
    expect(contrastRatio(fixed, bg)).toBeGreaterThanOrEqual(4.5);
    expect(Math.abs(toOklch(fixed)[2] - toOklch(parseColor("#3b82f6"))[2])).toBeLessThan(4);
    expect(fixContrast(rgb(0, 0, 0), bg, 4.5)).toEqual(rgb(0, 0, 0));
    expect(fixContrast(rgb(128, 128, 128), rgb(128, 128, 128), 21)).toBeNull();
  });
});

describe("colour vision deficiency", () => {
  it("leaves greys unchanged", () => {
    for (const t of ["protanopia", "deuteranopia", "tritanopia", "achromatopsia"] as const) {
      const g = simulateCvd(rgb(128, 128, 128), t);
      expect(Math.round(g.r), t).toBe(128);
      expect(Math.round(g.b), t).toBe(128);
    }
  });
  it("makes red and green hard to tell apart for deuteranopia", () => {
    const red = rgb(213, 94, 0);
    const green = rgb(0, 158, 115);
    expect(deltaE(simulateCvd(red, "deuteranopia"), simulateCvd(rgb(160, 160, 0), "deuteranopia"))).toBeLessThan(deltaE(red, rgb(160, 160, 0)));
    expect(deltaE(simulateCvd(red, "deuteranopia"), simulateCvd(green, "deuteranopia"))).toBeLessThan(deltaE(red, green));
  });
  it("turns everything grey for achromatopsia, keeping luminance", () => {
    const c = simulateCvd(rgb(255, 0, 0), "achromatopsia");
    expect(Math.round(c.r)).toBe(Math.round(c.g));
    expect(luminance(c)).toBeCloseTo(luminance(rgb(255, 0, 0)), 2);
  });
  it("processes pixel data the same way as single colours", () => {
    const px = new Uint8ClampedArray([255, 0, 0, 255, 0, 128, 255, 128]);
    simulateCvdPixels(px, "protanopia");
    const a = simulateCvd(rgb(255, 0, 0), "protanopia");
    expect(Math.abs(px[0] - a.r)).toBeLessThanOrEqual(1);
    expect(px[3]).toBe(255);
    expect(px[7]).toBe(128);
  });
});

describe("palettes", () => {
  const base = parseColor("#3b82f6");
  it("builds harmonies with the right number of colours, starting from the base", () => {
    expect(harmony(base, "complementary")).toHaveLength(2);
    expect(harmony(base, "triadic")).toHaveLength(3);
    expect(harmony(base, "tetradic")).toHaveLength(4);
    expect(harmony(base, "analogous")).toHaveLength(5);
    expect(toHex(harmony(base, "triadic")[0])).toBe("#3b82f6");
    const comp = toOklch(harmony(base, "complementary")[1])[2];
    expect(Math.abs(((comp - toOklch(base)[2] + 360) % 360) - 180)).toBeLessThan(6);
  });
  it("monochrome keeps the hue and orders by lightness", () => {
    const m = harmony(base, "monochrome");
    const L = m.map((c) => toOklch(c)[0]);
    expect([...L].sort((a, b) => a - b)).toEqual(L);
  });
  it("puts the base colour in the 50–950 scale, light to dark", () => {
    const s = colorScale(base);
    expect(s).toHaveLength(11);
    expect(s.filter((x) => x.isBase)).toHaveLength(1);
    expect(toHex(s.find((x) => x.isBase)!.color)).toBe("#3b82f6");
    const L = s.map((x) => toOklch(x.color)[0]);
    for (let i = 1; i < L.length; i++) expect(L[i]).toBeLessThan(L[i - 1]);
  });
  it("tints get lighter and shades darker", () => {
    const { tints, shades } = tintsAndShades(base, 4);
    expect(luminance(tints[3])).toBeGreaterThan(luminance(tints[0]));
    expect(luminance(shades[3])).toBeLessThan(luminance(shades[0]));
  });
});

describe("units", () => {
  it("converts between px, rem, em, pt and %", () => {
    const ctx = { root: 16, parent: 20 };
    expect(toPx(1.5, "rem", ctx)).toBe(24);
    expect(toPx(2, "em", ctx)).toBe(40);
    expect(toPx(12, "pt", ctx)).toBe(16);
    expect(fromPx(24, "rem", ctx)).toBe(1.5);
    expect(fromPx(10, "%", ctx)).toBe(50);
  });
  it("px-to-rem uses the root size and puts rem first for px input", async () => {
    const r = await runForm("px-to-rem", { value: 20, root: 10 });
    expect(r.results![0]).toMatchObject({ label: "rem", value: "2rem", primary: true });
    expect((await runForm("px-to-rem", { value: 1.5, unit: "rem" })).results![0]).toMatchObject({ label: "Pixels", value: "24px" });
    expect((await runForm("px-to-rem", { root: 0 })).error).toBe(true);
  });
  it("viewport units: vmin and vmax use the smaller and larger side", () => {
    expect(viewportPx(50, "vw", 1440, 900)).toBe(720);
    expect(viewportPx(10, "vmin", 390, 844)).toBe(39);
    expect(viewportPx(10, "vmax", 390, 844)).toBeCloseTo(84.4);
  });
  it("viewport calculator converts both ways and warns about vh on phones", async () => {
    expect((await runForm("viewport-calculator")).results![0].value).toBe("720px");
    expect((await runForm("viewport-calculator", { unit: "px", value: 144 })).results![0].value).toBe("10vw");
    expect((await runForm("viewport-calculator", { unit: "vh" })).note).toMatch(/svh/);
    expect((await runForm("viewport-calculator", { device: "custom", w: 0 })).note).toMatch(/Enter/);
  });
});

describe("clamp()", () => {
  it("matches the hand-worked example", () => {
    const c = clampFor({ minSize: 16, maxSize: 24, minVw: 320, maxVw: 1280, root: 16, unit: "rem" });
    expect(c.css).toBe("clamp(1rem, 0.8333rem + 0.8333vw, 1.5rem)");
    expect(c.at(320)).toBeCloseTo(16);
    expect(c.at(800)).toBeCloseTo(20);
    expect(c.at(2000)).toBe(24);
  });
  it("handles shrinking sizes and equal sizes", () => {
    const c = clampFor({ minSize: 24, maxSize: 16, minVw: 320, maxVw: 1280, root: 16, unit: "px" });
    expect(c.css).toBe("clamp(16px, 26.67px - 0.8333vw, 24px)");
    expect(clampFor({ minSize: 16, maxSize: 16, minVw: 320, maxVw: 1280, root: 16, unit: "rem" }).css).toBe("1rem");
  });
  it("rejects a reversed viewport range and warns about wide font ranges", async () => {
    expect(() => clampFor({ minSize: 1, maxSize: 2, minVw: 900, maxVw: 300, root: 16, unit: "rem" })).toThrow(/wider/);
    expect((await runForm("clamp-generator", { minSize: 16, maxSize: 64 })).note).toMatch(/1\.4\.4/);
    expect((await runForm("clamp-generator")).code!.text).toBe("h1 {\n  font-size: clamp(2rem, 1.3785rem + 2.6519vw, 3.5rem);\n}");
  });
});

describe("type and spacing scales", () => {
  it("multiplies by the ratio per step", () => {
    expect(typeScale(16, 1.25, 2, 1, "tshirt").map((s) => [s.name, +s.px.toFixed(2)])).toEqual([
      ["xl", 25],
      ["lg", 20],
      ["base", 16],
      ["sm", 12.8],
    ]);
  });
  it("names headings with h1 at the top", () => {
    expect(typeScale(16, 1.25, 3, 1, "heading").map((s) => s.name)).toEqual(["h1", "h2", "h3", "body", "small"]);
    expect(typeScale(16, 1.2, 8, 0, "heading").map((s) => s.name).slice(0, 3)).toEqual(["display-2", "display-1", "h1"]);
    expect(typeScale(16, 1.2, 1, 2, "step").map((s) => s.name)).toEqual(["step-1", "step-0", "step--1", "step--2"]);
  });
  it("writes tokens in each format", () => {
    const items = [{ name: "sm", value: "0.8rem" }];
    expect(tokens("text", items, "css")).toBe(":root {\n  --text-sm: 0.8rem;\n}");
    expect(tokens("text", items, "scss")).toBe("$text-sm: 0.8rem;");
    expect(tokens("text", items, "tailwind")).toContain("@theme");
    expect(JSON.parse(tokens("", items, "json"))).toEqual({ sm: "0.8rem" });
  });
  it("type-scale custom ratio and bad input", async () => {
    expect((await runForm("type-scale", { ratio: "custom", custom: 2, up: 1, down: 0 })).table!.rows[0][2]).toBe("32");
    expect((await runForm("type-scale", { ratio: "custom", custom: 1 })).error).toBe(true);
    expect((await runForm("type-scale")).preview!.html).toContain("The quick brown fox");
    expect((await runForm("type-scale", { sample: "<b>x</b>" })).preview!.html).not.toContain("<b>");
  });
  it("spacing scales", () => {
    expect(spacingScale(8, "linear", 3).map((s) => s.px)).toEqual([0, 8, 16, 24]);
    expect(spacingScale(4, "tshirt", 4).map((s) => s.name)).toEqual(["3xs", "2xs", "xs", "sm"]);
    expect(spacingScale(4, "fibonacci", 5).map((s) => s.px)).toEqual([4, 8, 12, 20, 32]);
    expect(spacingScale(10, "geometric", 3, 2).map((s) => s.px)).toEqual([10, 20, 40]);
  });
});

describe("grid and golden ratio", () => {
  it("snaps without floating-point surprises", () => {
    expect(snap(13, 8, "nearest")).toBe(16);
    expect(snap(11.9, 8, "nearest")).toBe(8);
    expect(snap(17, 8, "up")).toBe(24);
    expect(snap(23, 8, "down")).toBe(16);
    expect(snap(0.3, 0.1, "up")).toBeCloseTo(0.3);
    expect(() => snap(1, 0, "up")).toThrow();
  });
  it("finds numbers in pasted text", () => {
    expect(numbersIn("13px, 22 / 37.5rem -4")).toEqual([13, 22, 37.5, -4]);
  });
  it("grid calculator reports changes", async () => {
    const r = await runForm("grid-calculator", { values: "16, 13" });
    expect(r.results![0].value).toBe("16, 16");
    expect(r.results![1].value).toBe("1 of 2");
    expect((await runForm("grid-calculator", { values: "none" })).note).toMatch(/Enter/);
  });
  it("golden ratio splits a size into φ parts", async () => {
    const r = await runForm("golden-ratio", { value: 1000 });
    expect(r.results![0].value).toBe("618.03px");
    expect(r.results![1].value).toBe("381.97px");
    expect(PHI).toBeCloseTo(1.6180339887, 9);
  });
});


describe("colour tools", () => {
  it("color-tools converts and explains bad input", async () => {
    const r = await runForm("color-tools", { color: "tomato" });
    expect(r.results![0]).toMatchObject({ label: "HEX", value: "#ff6347" });
    expect(r.results!.find((x) => x.label === "CSS name")?.value).toBe("tomato");
    expect(r.swatches![0].color).toBe("#ff6347");
    expect((await runForm("color-tools", { color: "#zz" })).error).toBe(true);
    expect((await runForm("color-tools", { color: "#3b82f680" })).note).toMatch(/50% opaque/);
  });
  it("contrast-checker grades, suggests a passing colour and classes large text", async () => {
    const r = await runForm("contrast-checker", { fg: "#777777", bg: "#ffffff" });
    expect(r.results![0].value).toBe("4.47:1");
    expect(r.results![1].value).toBe("Fail");
    expect(r.results![3].value).toBe("Pass");
    const fix = parseColor(r.swatches![0].color);
    expect(contrastRatio(fix, parseColor("#fff"))).toBeGreaterThanOrEqual(4.5);
    expect((await runForm("contrast-checker", { fg: "#777777", size: 24 })).results![0].hint).toMatch(/large text: passes WCAG AA/);
    expect((await runForm("contrast-checker", { fg: "#000", bg: "#fff" })).swatches).toBeUndefined();
    expect((await runForm("contrast-checker", { fg: "nope" })).error).toBe(true);
  });
  it("palette-generator builds each palette kind", async () => {
    expect((await runForm("palette-generator")).swatches).toHaveLength(11);
    expect((await runForm("palette-generator", { mode: "tints", steps: 3 })).swatches).toHaveLength(7);
    expect((await runForm("palette-generator", { mode: "triadic" })).swatches).toHaveLength(3);
    const ok = await runForm("palette-generator", { mode: "complementary", space: "oklch", format: "css", name: "Brand Blue" });
    expect(ok.code!.text).toMatch(/--Brand-Blue-1: oklch\(/);
  });
});


describe("CSS effects", () => {
  it("box-shadow: single and layered", () => {
    const c = parseColor("#000");
    expect(boxShadow({ x: 0, y: 4, blur: 8, spread: 0, color: c, opacity: 0.2, layers: 1, inset: false })).toBe("0 4px 8px 0 rgb(0 0 0 / 0.2)");
    const layered = boxShadow({ x: 0, y: 16, blur: 32, spread: 0, color: c, opacity: 0.2, layers: 3, inset: true }).split(",\n");
    expect(layered).toHaveLength(3);
    expect(layered[2].trim()).toMatch(/^inset 0 16px 32px 0 /);
    expect(layered[0].trim()).toMatch(/^inset 0 4px 8px 0 /);
  });
  it("border-radius picks the shortest shorthand", () => {
    expect(radiusShorthand("8px", "8px", "8px", "8px")).toBe("8px");
    expect(radiusShorthand("8px", "0", "8px", "0")).toBe("8px 0");
    expect(radiusShorthand("1px", "2px", "3px", "2px")).toBe("1px 2px 3px");
    expect(radiusShorthand("1px", "2px", "3px", "4px")).toBe("1px 2px 3px 4px");
  });
  it("border-radius tool converts units", async () => {
    expect((await runForm("border-radius", { unit: "rem", tl: 8, tr: 8, br: 8, bl: 8 })).results![0].value).toBe("0.5rem");
    expect((await runForm("border-radius", { unit: "%", tl: 50, tr: 50, br: 50, bl: 50 })).note).toMatch(/elliptical/);
  });
  it("glass CSS has both backdrop-filter lines", () => {
    const g = glassCss({ tint: parseColor("#fff"), alpha: 0.2, blur: 16, saturate: 160, border: 0.3, radius: 20 });
    expect(g).toContain("-webkit-backdrop-filter: blur(16px) saturate(160%);");
    expect(g).toContain("background: rgb(255 255 255 / 0.2);");
  });
  it("neumorphism uses a lighter and a darker tone of the surface", () => {
    const base = parseColor("#e0e5ec");
    const { light, dark } = neuTones(base, 0.15);
    expect(luminance(light)).toBeGreaterThan(luminance(base));
    expect(luminance(dark)).toBeLessThan(luminance(base));
    expect(neumorphismCss({ base, distance: 10, blur: 20, intensity: 0.15, radius: 20, shape: "pressed" })).toContain("inset 10px 10px 20px");
    expect(neumorphismCss({ base, distance: 10, blur: 20, intensity: 0.15, radius: 20, shape: "convex" })).toContain("linear-gradient(145deg");
  });
  it("buttons pick readable text and include every state", () => {
    const b = buttonCss({ style: "solid", color: parseColor("#fde047"), radius: 8, padX: 20, padY: 10, fontSize: 16, weight: 600, className: "cta" });
    expect(toHex(b.text)).toBe("#111111");
    for (const sel of [".cta {", ".cta:hover", ".cta:active", ".cta:focus-visible", ".cta:disabled", "prefers-reduced-motion"]) expect(b.css).toContain(sel);
    expect(toHex(buttonCss({ style: "solid", color: parseColor("#1e3a8a"), radius: 8, padX: 20, padY: 10, fontSize: 16, weight: 600, className: "x" }).text)).toBe("#ffffff");
  });
  it("button tool reports contrast and sanitises the class name", async () => {
    const r = await runForm("css-button-generator", { className: "9 my btn!" });
    expect(r.code!.text).toContain("._9-my-btn- {");
    expect(r.results![0].label).toBe("Text contrast");
    expect((await runForm("css-button-generator", { label: "<img src=x>" })).preview!.html).not.toContain("<img");
  });
  it("neo-brutal press moves into the shadow", () => {
    const nb = neoBrutalCss({ bg: parseColor("#fde047"), border: 3, borderColor: parseColor("#111"), x: 6, y: 6, shadow: parseColor("#111"), radius: 8 });
    expect(nb.box).toContain("box-shadow: 6px 6px 0 #111111;");
    expect(nb.active).toContain("translate(6px, 6px)");
  });
  it("text shadows: layer counts per style", () => {
    const o = { color: parseColor("#9a3412"), depth: 5, blur: 0, angle: 45 };
    expect(textShadow("extrude", o).split(",\n")).toHaveLength(6);
    expect(textShadow("long", o).split(",\n")).toHaveLength(5);
    expect(textShadow("outline", { ...o, depth: 2 }).split(",\n")).toHaveLength(16);
    expect(textShadow("neon", o)).toContain("0 0 ");
    expect(textShadow("retro", o).split(", ").length).toBe(2);
    expect(textShadow("soft", { ...o, angle: 90 })).toMatch(/^0 5px 0 /);
  });
  it("blobs are repeatable per seed and a circle at zero randomness", () => {
    expect(blobRadius(3, 20)).toBe(blobRadius(3, 20));
    expect(blobRadius(3, 20)).not.toBe(blobRadius(4, 20));
    expect(blobRadius(1, 0)).toBe("50% 50% 50% 50% / 50% 50% 50% 50%");
    const parts = blobRadius(9, 45).replace(/%/g, "").split(/\s|\//).filter(Boolean).map(Number);
    expect(parts.every((p) => p >= 5 && p <= 95)).toBe(true);
  });
  it("blob tool adds a reduced-motion rule when animated", async () => {
    expect((await runForm("css-blob-generator", { animate: true })).code!.text).toContain("prefers-reduced-motion");
    expect((await runForm("css-blob-generator", { color2: "" })).code!.text).not.toContain("gradient");
  });
});


describe("backgrounds", () => {
  it("reads gradient stops with and without positions, including rgb() with spaces", () => {
    const s = parseStops("#ff0000 0%\nrgb(0 0 255 / 50%) 40\nlime");
    expect(s.map((x) => x.pos)).toEqual([0, 40, null]);
    expect(s[1].color.a).toBe(0.5);
    expect(() => parseStops("#fff")).toThrow(/two colours/);
    expect(() => parseStops("#fff\nnotacolour 20%")).toThrow(/Line 2/);
  });
  it("writes linear, radial and conic gradients with an interpolation space", () => {
    const stops = parseStops("#000\n#fff 100%");
    const base = { angle: 90, stops, shape: "circle" as const, position: "center", repeating: false };
    expect(gradientCss({ ...base, type: "linear", space: "srgb" })).toBe("linear-gradient(90deg, #000000, #ffffff 100%)");
    expect(gradientCss({ ...base, type: "linear", space: "oklab" })).toBe("linear-gradient(in oklab 90deg, #000000, #ffffff 100%)");
    expect(gradientCss({ ...base, type: "radial", space: "oklch", repeating: true })).toBe("repeating-radial-gradient(in oklch shorter hue circle at center, #000000, #ffffff 100%)");
    expect(gradientCss({ ...base, type: "conic", space: "srgb", position: "top left" })).toBe("conic-gradient(from 90deg at top left, #000000, #ffffff 100%)");
  });
  it("gradient tool adds an sRGB fallback line", async () => {
    const r = await runForm("gradient-generator");
    expect(r.code!.text.split("\n")).toHaveLength(2);
    expect(r.code!.text).toContain("in oklab");
    expect((await runForm("gradient-generator", { space: "srgb" })).code!.text.split("\n")).toHaveLength(1);
    expect((await runForm("gradient-generator", { stops: "red" })).error).toBe(true);
  });
  it("mesh points are repeatable, spread out and inside the canvas", () => {
    const cols = [parseColor("red"), parseColor("blue")];
    const a = meshPoints(cols, 5, 7);
    expect(a).toEqual(meshPoints(cols, 5, 7));
    expect(a).toHaveLength(5);
    expect(a.every((p) => p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100)).toBe(true);
    expect(a[2].color).toEqual(cols[0]);
    expect(meshCss(parseColor("#fff"), a, 50).image.split("radial-gradient")).toHaveLength(6);
  });
  it("every pattern produces background CSS, and SVG patterns are url-safe", () => {
    const o = { fg: parseColor("#6366f1"), bg: parseColor("#eef2ff"), size: 24, weight: 2 };
    for (const k of Object.keys(PATTERN_LABELS) as PatternKind[]) {
      const css = patternCss(k, o).join("\n");
      expect(css, k).toContain("background-color: #eef2ff;");
      expect(css, k).toContain("background-image:");
      const inner = css.match(/data:image\/svg\+xml,([^"]*)"\)/)?.[1];
      if (css.includes("data:image/svg+xml")) expect(inner, k).toMatch(/^[^<>#"]+$/);
    }
  });
  it("svgDataUri escapes what CSS urls need", () => {
    expect(svgDataUri('<svg fill="#fff"/>')).toBe("url(\"data:image/svg+xml,%3Csvg fill='%23fff'/%3E\")");
  });
  it("noise SVG clamps its settings and can be greyscale", () => {
    const s = noiseSvg({ frequency: 9, octaves: 20, opacity: 2, size: 100, mono: true, seed: 5 });
    expect(s).toContain('baseFrequency="2"');
    expect(s).toContain('numOctaves="6"');
    expect(s).toContain('opacity="1"');
    expect(s).toContain('type="saturate"');
    expect(noiseSvg({ frequency: 0.8, octaves: 3, opacity: 0.3, size: 100, mono: false, seed: 5 })).not.toContain("saturate");
  });
  it("wallpapers: every style makes a valid-looking SVG of the right size", () => {
    for (const style of ["mesh", "aurora", "linear", "radial", "dots", "grid", "stripes"] as const) {
      const svg = wallpaperSvg({ width: 1920, height: 1080, style, colors: [parseColor("#f472b6"), parseColor("#22d3ee")], base: parseColor("#0f172a"), seed: 1, grain: 0.2, angle: 45 });
      expect(svg, style).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="1920" height="1080"/);
      expect(svg, style).toContain('filter="url(#grain)"');
      expect((svg.match(/<svg/g) ?? []).length).toBe(1);
    }
    expect(wallpaperSvg({ width: 10, height: 10, style: "linear", colors: [], base: parseColor("#000"), seed: 1, grain: 0, angle: 0 })).not.toContain("grain");
  });
});


describe("fonts", () => {
  const ttf = new Uint8Array(readFileSync("node_modules/pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf"));

  /** Wrap an sfnt in a WOFF 1 container with zlib-compressed tables, as font tools do. */
  function toWoff(sfnt: Uint8Array): Uint8Array {
    const dv = new DataView(sfnt.buffer, sfnt.byteOffset, sfnt.byteLength);
    const n = dv.getUint16(4);
    const parts: { tag: number; data: Uint8Array; orig: number; sum: number }[] = [];
    for (let i = 0; i < n; i++) {
      const o = 12 + i * 16;
      const off = dv.getUint32(o + 8);
      const len = dv.getUint32(o + 12);
      const raw = sfnt.subarray(off, off + len);
      const z = new Uint8Array(deflateSync(raw));
      parts.push({ tag: dv.getUint32(o), data: z.length < len ? z : raw, orig: len, sum: dv.getUint32(o + 4) });
    }
    let off = 44 + n * 20;
    const offsets = parts.map((p) => {
      const at = off;
      off += (p.data.length + 3) & ~3;
      return at;
    });
    const out = new Uint8Array(off);
    const w = new DataView(out.buffer);
    out.set([0x77, 0x4f, 0x46, 0x46]);
    w.setUint32(4, dv.getUint32(0));
    w.setUint32(8, off);
    w.setUint16(12, n);
    parts.forEach((p, i) => {
      const o = 44 + i * 20;
      w.setUint32(o, p.tag);
      w.setUint32(o + 4, offsets[i]);
      w.setUint32(o + 8, p.data.length);
      w.setUint32(o + 12, p.orig);
      w.setUint32(o + 16, p.sum);
      out.set(p.data, offsets[i]);
    });
    return out;
  }

  it("reads a TrueType font's names, metrics and characters", async () => {
    const f = await readFont(ttf);
    expect(f.format).toBe("TrueType");
    expect(f.family).toBe("Liberation Sans");
    expect(f.style).toBe("Regular");
    expect(f.weight).toBe(400);
    expect(f.unitsPerEm).toBe(2048);
    expect(f.glyphs).toBeGreaterThan(500);
    expect(f.codepoints).toContain(0x41);
    expect(f.codepoints).toContain(0x416);
    expect(f.scripts).toEqual(expect.arrayContaining(["Latin", "Greek", "Cyrillic"]));
    expect(f.names.License ?? f.names.Copyright).toBeTruthy();
    expect(f.axes).toEqual([]);
    expect(f.italic).toBe(false);
  });
  it("reads the same details from a WOFF 1 file", async () => {
    const a = await readFont(ttf);
    const b = await readFont(toWoff(ttf));
    expect(b.format).toBe("WOFF");
    expect(b.family).toBe(a.family);
    expect(b.codepointCount).toBe(a.codepointCount);
    expect(b.features).toEqual(a.features);
  });
  it("explains WOFF 2 and rejects files that aren't fonts", async () => {
    const w2 = new Uint8Array(readFileSync("node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2"));
    expect((await readFont(w2)).limited).toMatch(/Brotli/);
    await expect(readFont(new TextEncoder().encode("hello, this is plainly not a font file"))).rejects.toThrow(/doesn't look like a font/);
    await expect(readFont(new Uint8Array(4))).rejects.toThrow(/too small/);
    await expect(readFont(ttf.subarray(0, 400))).rejects.toThrow(/cut short/);
  });
  it("names weights and builds Google Fonts URLs without asking for missing weights", () => {
    expect(weightName(700)).toBe("Bold");
    expect(weightName(350)).toBe("Regular");
    expect(googleFontsUrl("Playfair Display", 700, "Inter")).toBe("https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Inter:wght@400;700&display=swap");
    expect(googleFontsUrl("Manrope", 800, "Manrope")).toBe("https://fonts.googleapis.com/css2?family=Manrope:wght@400;700;800&display=swap");
    expect(cleanFamily('Inter"><script>')).toBe("Interscript");
  });
  it("font-pairing loads remote fonts only when asked", async () => {
    expect((await runForm("font-pairing")).preview!.fonts).toEqual([]);
    expect((await runForm("font-pairing", { load: true })).preview!.fonts![0]).toMatch(/^https:\/\/fonts\.googleapis\.com\//);
    expect((await runForm("font-pairing", { pair: "custom", heading: "", body: "Inter" })).note).toMatch(/Enter/);
    expect(new Set(PAIRINGS.map((p) => p.id)).size).toBe(PAIRINGS.length);
  });
});


describe("SVG", () => {
  it("parses and re-serialises, keeping text content", () => {
    const svg = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><text x="1">A &amp; B</text><g/></svg>');
    expect(serialize(svg)).toBe('<svg xmlns="http://www.w3.org/2000/svg"><text x="1">A &amp; B</text><g/></svg>');
  });
  it("explains broken markup", () => {
    expect(() => parseSvg("")).toThrow(/Paste SVG/);
    expect(() => parseSvg("<div></div>")).toThrow(/isn't an SVG/);
    expect(() => parseSvg("<svg><g></svg>")).toThrow(/never closed|matching/);
    expect(() => parseSvg("<svg></g></svg>")).toThrow(/matching opening/);
  });
  it("rounds numbers and drops leading zeros", () => {
    expect(roundNum("0.50000", 2)).toBe(".5");
    expect(roundNum("-0.004", 2)).toBe("0");
    expect(roundNum("120.000000", 2)).toBe("120");
    expect(roundNum("-0.256", 2)).toBe("-.26");
  });
  it("minifies path data without merging numbers", () => {
    expect(minifyPath("M 80.00000 125.00000 L 108.50000 153.25000 L 162.00000 92.00000", 2)).toBe("M80 125L108.5 153.25L162 92");
    expect(minifyPath("M 0.5 0.5 L -1 -2", 2)).toBe("M.5.5L-1-2");
    expect(minifyPath("M 1 0.5", 2)).toBe("M1 .5");
    expect(minifyPath("M1e-5 2", 2)).toBe("M0 2");
  });
  it("optimizes the sample: smaller, editor data and metadata gone, title kept", () => {
    const r = optimizeSvg(SAMPLE_SVG);
    expect(r.after).toBeLessThan(r.before * 0.6);
    expect(r.output).not.toMatch(/inkscape|metadata|<!--|<\?xml|xlink|version=/);
    expect(r.output).toContain("<title>Badge</title>");
    expect(r.output).toContain('fill="#fff"');
    expect(r.output).toContain('stroke="#4f46e5"');
    expect(r.output).not.toContain("<g");
    expect(r.output).not.toContain('id="');
    expect(() => parseSvg(r.output)).not.toThrow();
  });
  it("keeps ids that are referenced, and strips scripts and handlers", () => {
    const src = '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script><defs><linearGradient id="g"/></defs><rect fill="url(#g)" id="x"/><a href="javascript:alert(3)"><path d="M0 0"/></a></svg>';
    const out = optimizeSvg(src).output;
    expect(out).toContain('id="g"');
    expect(out).not.toContain('id="x"');
    expect(out).not.toMatch(/onload|script|javascript/i);
    const kept = optimizeSvg(src, { ...DEFAULT_OPTIMIZE, removeScripts: false }).output;
    expect(kept).toContain("onload");
  });
  it("optimizer tool reports savings and errors", async () => {
    const r = await runText("svg-optimizer", SAMPLE_SVG);
    expect(r.stats!.map((s) => s.label)).toEqual(["Before", "After", "Saved"]);
    expect(r.note).toMatch(/Removed: .*editor data/);
    expect((await runText("svg-optimizer", "<svg>")).error).toBe(true);
    expect((await runText("svg-optimizer", SAMPLE_SVG, { pretty: true })).output.split("\n").length).toBeGreaterThan(3);
  });
  it("inspects size, colours and safety", () => {
    const r = inspectSvg(SAMPLE_SVG);
    expect(r.size).toEqual({ w: 240, h: 240 });
    expect(r.ratio).toBe("1:1");
    expect(r.colors).toEqual(expect.arrayContaining(["#ffffff", "#4f46e5"]));
    expect(r.title).toBe("Badge");
    expect(r.issues[0].text).toMatch(/safe to use/);
    const bad = inspectSvg('<svg viewBox="0 0 100 50"><script/><image href="https://example.com/a.png"/><rect onclick="x()"/></svg>');
    expect(bad.size).toEqual({ w: 100, h: 50 });
    expect(bad.issues.filter((i) => i.level === "danger")).toHaveLength(2);
    expect(bad.issues.some((i) => /external file/.test(i.text))).toBe(true);
    expect(inspectSvg("<svg/>").size).toEqual({ w: 300, h: 150 });
    expect(inspectSvg('<svg width="2in" viewBox="0 0 2 1"/>').size).toEqual({ w: 192, h: 96 });
  });
  it("withSize sets pixel dimensions and keeps the drawing scalable", () => {
    const out = withSize('<svg width="24" height="12"><path d="M0 0"/></svg>', 480, 240);
    expect(out).toContain('viewBox="0 0 24 12"');
    expect(out).toContain('width="480" height="240"');
    expect(out).toContain('xmlns="http://www.w3.org/2000/svg"');
  });
});
