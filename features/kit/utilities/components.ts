/** Custom-interface Utilities tools, each loaded as its own chunk. */
import type { ComponentType } from "react";

export const COMPONENTS: Record<string, () => Promise<{ default: ComponentType }>> = {
  Stopwatch: () => import("./components/Stopwatch"),
  Timer: () => import("./components/Timer"),
  Pomodoro: () => import("./components/Pomodoro"),
  Calculator: () => import("./components/Calculator"),
  CalculatorPro: () => import("./components/Calculator").then((m) => ({ default: m.ProCalculator })),
  QrScanner: () => import("./components/QrScanner"),
};
