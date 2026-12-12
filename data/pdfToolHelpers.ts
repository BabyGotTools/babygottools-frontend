/** Shared builders for PDF tool registry entries (used by pdfTools.ts and pdfToolsMore.ts). */
import type { AccentTone, EngineSpecCell, HeroMetric, RelatedTool, ToolHeroChip } from "./pdfToolTypes";

/* ---------------- helpers for recurring reference patterns ---------------- */

export const pulseChip = (label: string): ToolHeroChip => ({ label, style: "pulse" });
export const strongChip = (label = "100% In-Memory"): ToolHeroChip => ({ label, style: "strong" });
export const softChip = (label = "No Signups"): ToolHeroChip => ({ label, style: "soft" });

export const heroMetrics = (speed: string, savings: string, savingsNote: string): HeroMetric[] => [
  { label: "Speed", value: speed, note: "per run", live: true },
  { label: "Sandbox", value: "Air-Gap", note: "0 KB Network", lock: true },
  { label: "Output", value: savings, note: savingsNote },
];

export const engineSpecs = (engine: string, compliance: string): EngineSpecCell[] => [
  { label: "THREAD POOL", value: "Web Workers" },
  { label: "HEAP ALLOCATION", value: "512 MB Dynamic" },
  { label: "SIMD SUPPORT", value: "Hardware Accelerated", tone: "tertiary" },
  { label: "PDF COMPLIANCE", value: compliance },
  { label: "RUNTIME", value: engine },
  { label: "NETWORK", value: "0 KB Outbound", tone: "tertiary" },
];

export const privacyCapability = (): {
  title: string;
  icon: string;
  iconTone: AccentTone;
  desc: string;
  metaLabel: string;
  metaValue: string;
  metaTone: AccentTone;
} => ({
  title: "Zero Server Uploads",
  icon: "cloud_off",
  iconTone: "tertiary",
  desc: "Your documents never leave the browser tab. Every byte is processed inside an in-memory sandbox — disconnect the network and every tool executes identically.",
  metaLabel: "Network Footprint",
  metaValue: "0 KB",
  metaTone: "tertiary",
});

export const related = (
  slug: string,
  title: string,
  subtitle: string,
  icon: string,
  iconTone: AccentTone
): RelatedTool => ({ slug, title, subtitle, icon, iconTone });

/** Shortcut: related tools that live in the same category (hub + neighbors). */
export const pdfRelated = (slugs: [string, string, string, string][]): RelatedTool[] =>
  slugs.map(([slug, title, subtitle, icon]) => related(slug, title, subtitle, icon, "primary"));

