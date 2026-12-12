import { describe, expect, it } from "vitest";
import * as vw from "@/features/pdf-tools/engines/view";

describe("view helpers", () => {
  it("normalises a dragged selection and maps it to pixels", () => {
    expect(vw.normaliseRect({ x: 0.8, y: 0.9 }, { x: 0.2, y: -0.1 })).toEqual({ x: 0.2, y: 0, w: 0.6000000000000001, h: 0.9 });
    // A4 at 144 DPI is 1191 × 1684 px; the top-left quarter.
    expect(vw.pixelRect({ x: 0, y: 0, w: 0.5, h: 0.5 }, 595.28, 841.89, 144)).toEqual({ x: 0, y: 0, w: 596, h: 842 });
    expect(vw.pixelRect({ x: 0.99, y: 0.99, w: 0.5, h: 0.5 }, 100, 100, 72)).toEqual({ x: 99, y: 99, w: 1, h: 1 });
  });

  it("keeps renders under the canvas limit", () => {
    expect(vw.safeScale(612, 792, 2)).toBe(2);
    const s = vw.safeScale(2384, 3370, 600 / 72);
    expect(2384 * s * 3370 * s).toBeLessThanOrEqual(16_000_001);
  });

  it("pads a smaller page with white", () => {
    const p = vw.padTo({ data: new Uint8ClampedArray([0, 0, 0, 255]), width: 1, height: 1 }, 2, 1);
    expect([...p.data]).toEqual([0, 0, 0, 255, 255, 255, 255, 255]);
  });

  it("diffs text by words and pairs pages", () => {
    const d = vw.textChanges("The total is  100 euros\n", "The total is 120 euros");
    expect([d.added, d.removed]).toEqual([1, 1]);
    expect(d.parts.filter((p) => p.kind !== "same").map((p) => `${p.kind}:${p.text}`)).toEqual(["removed:100", "added:120"]);
    expect(vw.textChanges("a  b", "a b").added).toBe(0);
    expect(vw.pagePairs(2, 3)).toEqual([[0, 0], [1, 1], [null, 2]]);
  });
});
