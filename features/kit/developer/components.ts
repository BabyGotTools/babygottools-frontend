/** Custom-interface Developer tools, each loaded as its own chunk. */
import type { ComponentType } from "react";

export const COMPONENTS: Record<string, () => Promise<{ default: ComponentType }>> = {
  RegexLibrary: () => import("./components/RegexLibrary"),
  HttpStatus: () => import("./components/HttpStatus"),
  HttpHeaders: () => import("./components/HttpHeaders"),
  ChmodCalculator: () => import("./components/ChmodCalculator"),
  HttpClient: () => import("./components/HttpClient"),
  GitCommands: () => import("./components/GitCommands"),
  GitignoreGenerator: () => import("./components/GitignoreGenerator"),
  HashGenerator: () => import("./components/HashGenerator"),
  JwtGenerator: () => import("./components/JwtGenerator"),
  AsciiTable: () => import("./components/AsciiTable"),
  KeyboardInspector: () => import("./components/KeyboardInspector"),
  BrowserInfo: () => import("./components/BrowserInfo"),
  HtmlPlayground: () => import("./components/Playground").then((m) => ({ default: m.HtmlPlayground })),
  CssPlayground: () => import("./components/Playground").then((m) => ({ default: m.CssPlayground })),
  JsPlayground: () => import("./components/JsPlayground"),
  CodeToImage: () => import("./components/CodeToImage"),
};
