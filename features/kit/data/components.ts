/** Custom-interface Data tools, each loaded as its own chunk. */
import type { ComponentType } from "react";

export const COMPONENTS: Record<string, () => Promise<{ default: ComponentType }>> = {
  CsvAnalyzer: () => import("./components/tools").then((m) => ({ default: m.CsvAnalyzer })),
  CsvSortFilter: () => import("./components/tools").then((m) => ({ default: m.CsvSortFilter })),
  CsvChart: () => import("./components/tools").then((m) => ({ default: m.CsvChart })),
  JsonViewer: () => import("./components/tools").then((m) => ({ default: m.JsonViewer })),
  JsonStudio: () => import("./components/tools").then((m) => ({ default: m.JsonStudio })),
  CsvStudio: () => import("./components/tools").then((m) => ({ default: m.CsvStudio })),
};
