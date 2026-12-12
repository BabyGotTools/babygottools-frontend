"use client";

/** Lazily loaded workspaces for the PDF tools added in Phase 2 (each route ships only its own code). */
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { PdfTool } from "@/data/pdfToolTypes";
import WorkspaceSkeleton from "../../components/WorkspaceSkeleton";

type WS = ComponentType<{ tool: PdfTool }>;
type Mod = Record<string, unknown>;

const pick = (load: () => Promise<Mod>, name = "default"): WS =>
  dynamic(() => load().then((m) => ({ default: m[name] as WS })), { ssr: false, loading: () => <WorkspaceSkeleton /> });

const stamp = () => import("./StampWorkspace") as Promise<Mod>;
const pages = () => import("./PagesWorkspace") as Promise<Mod>;
const security = () => import("./SecurityWorkspace") as Promise<Mod>;
const inspect = () => import("./InspectWorkspace") as Promise<Mod>;
const fileData = () => import("./FileDataWorkspace") as Promise<Mod>;
const view = () => import("./ViewWorkspace") as Promise<Mod>;
const edit = () => import("./EditWorkspace") as Promise<Mod>;

export const MORE_LOADERS: Record<string, WS> = {
  "add-page-numbers": pick(stamp, "AddPageNumbers"),
  "bates-numbering": pick(stamp, "BatesNumbering"),
  "pdf-header-footer": pick(stamp, "HeaderFooter"),
  "add-date-to-pdf": pick(stamp, "AddDate"),
  "watermark-pdf": pick(() => import("./WatermarkWorkspace") as Promise<Mod>),
  "add-pdf-margins": pick(pages, "AddMargins"),
  "resize-pdf": pick(pages, "ResizePdf"),
  "crop-pdf": pick(pages, "CropPdf"),
  "pdf-booklet": pick(pages, "Booklet"),
  "duplicate-pdf-pages": pick(pages, "DuplicatePages"),
  "reverse-pdf": pick(pages, "ReversePdf"),
  "merge-front-back-scans": pick(() => import("./InterleaveWorkspace") as Promise<Mod>),
  "protect-pdf": pick(security, "ProtectPdf"),
  "unlock-pdf": pick(security, "UnlockPdf"),
  "change-pdf-password": pick(security, "ChangePassword"),
  "restrict-pdf": pick(security, "RestrictPdf"),
  "pdf-structure-inspector": pick(inspect, "StructureInspector"),
  "pdf-font-inspector": pick(inspect, "FontInspector"),
  "pdf-color-space-inspector": pick(inspect, "ColorSpaceInspector"),
  "pdf-version-checker": pick(inspect, "VersionChecker"),
  "pdf-page-size": pick(inspect, "PageSizeChecker"),
  "pdf-size-analyzer": pick(inspect, "SizeAnalyzer"),
  "pdf-word-counter": pick(inspect, "WordCounter"),
  "pdf-metadata-editor": pick(fileData, "MetadataEditor"),
  "pdf-attachments": pick(fileData, "Attachments"),
  "extract-pdf-images": pick(fileData, "ExtractImages"),
  "pdf-viewer": pick(view, "PdfViewer"),
  "pdf-presentation": pick(view, "PdfPresentation"),
  "pdf-screenshot": pick(view, "PdfScreenshot"),
  "compare-pdf": pick(view, "ComparePdf"),
  "pdf-editor": pick(edit, "PdfEditor"),
  "annotate-pdf": pick(edit, "AnnotatePdf"),
  "sign-pdf": pick(edit, "SignPdf"),
  "redact-pdf": pick(edit, "RedactPdf"),
};
