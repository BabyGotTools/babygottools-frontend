/** Files tools: each has its own interface. */
import type { ComponentType } from "react";

type Loader = () => Promise<{ default: ComponentType }>;

export const COMPONENTS: Record<string, Loader> = {
  ZipExtractor: () => import("./components/ZipExtractor"),
  ZipCreator: () => import("./components/ZipCreator"),
  BatchRename: () => import("./components/BatchRename"),
  DuplicateFinder: () => import("./components/DuplicateFinder"),
  FileCompare: () => import("./components/FileCompare"),
  FileInspector: () => import("./components/FileInspector"),
  FolderAnalyzer: () => import("./components/FolderAnalyzer"),
  HexViewer: () => import("./components/HexViewer"),
  BatchImages: () => import("./components/BatchImages"),
};
