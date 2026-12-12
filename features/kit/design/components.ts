/** Custom-interface Design tools, each loaded as its own chunk. */
import type { ComponentType } from "react";

export const COMPONENTS: Record<string, () => Promise<{ default: ComponentType }>> = {
  ColorBlindness: () => import("./components/ColorBlindness"),
  NoiseGenerator: () => import("./components/NoiseGenerator"),
  BackgroundGenerator: () => import("./components/BackgroundGenerator"),
  FontInspector: () => import("./components/FontInspector"),
  SvgInspector: () => import("./components/SvgTools").then((m) => ({ default: m.SvgInspector })),
  SvgToPng: () => import("./components/SvgTools").then((m) => ({ default: m.SvgToPng })),
};
