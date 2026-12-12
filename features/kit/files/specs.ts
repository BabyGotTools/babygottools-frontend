"use client";

import type { ToolSpec } from "../types";

const component = (name: string): ToolSpec => ({ kind: "component", component: name });

export const SPECS: Record<string, ToolSpec> = {
  "zip-tool": component("ZipExtractor"),
  "zip-create": component("ZipCreator"),
  "batch-rename": component("BatchRename"),
  "duplicate-files": component("DuplicateFinder"),
  "file-compare": component("FileCompare"),
  "file-inspector": component("FileInspector"),
  "file-size-analyzer": component("FolderAnalyzer"),
  "hex-viewer": component("HexViewer"),
  "batch-images": component("BatchImages"),
};
