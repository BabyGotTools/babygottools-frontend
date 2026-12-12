/** Folder analysis: a size tree, totals by kind of file, the largest files, and duplicate grouping. */
import { extensionOf } from "./detect";

export interface FileItem {
  /** Path inside the dropped folder, with "/" separators. */
  path: string;
  size: number;
  modified?: number;
}

export interface TreeNode {
  name: string;
  path: string;
  size: number;
  files: number;
  children: TreeNode[];
  /** True for a file, false for a folder. */
  leaf: boolean;
}

export function buildTree(items: FileItem[]): TreeNode {
  const root: TreeNode = { name: "", path: "", size: 0, files: 0, children: [], leaf: false };
  for (const it of items) {
    const parts = it.path.split("/").filter(Boolean);
    let node = root;
    node.size += it.size;
    node.files += 1;
    parts.forEach((part, i) => {
      const leaf = i === parts.length - 1;
      const path = parts.slice(0, i + 1).join("/");
      let child = node.children.find((c) => c.name === part && c.leaf === leaf);
      if (!child) {
        child = { name: part, path, size: 0, files: 0, children: [], leaf };
        node.children.push(child);
      }
      child.size += it.size;
      child.files += 1;
      node = child;
    });
  }
  const sort = (n: TreeNode) => {
    n.children.sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));
    n.children.forEach(sort);
  };
  sort(root);
  return root;
}

export const KINDS = ["Images", "Videos", "Audio", "Documents", "Spreadsheets", "Presentations", "Archives", "Code", "Fonts", "Programs", "Data", "Other"] as const;
export type Kind = (typeof KINDS)[number];

const BY_EXT: Record<string, Kind> = {};
const add = (kind: Kind, exts: string) => exts.split(" ").forEach((e) => (BY_EXT[e] = kind));
add("Images", "jpg jpeg png gif webp avif heic heif bmp tif tiff svg ico psd ai raw cr2 cr3 nef arw dng jxl");
add("Videos", "mp4 m4v mov avi mkv webm wmv flv mpg mpeg 3gp ts m2ts");
add("Audio", "mp3 wav flac aac m4a ogg oga opus wma aiff aif mid midi");
add("Documents", "pdf doc docx odt rtf txt md pages epub tex");
add("Spreadsheets", "xls xlsx ods csv tsv numbers");
add("Presentations", "ppt pptx odp key");
add("Archives", "zip rar 7z tar gz tgz bz2 xz zst iso dmg cab");
add("Code", "js mjs cjs ts tsx jsx css scss html htm py rb go rs java kt c h cpp hpp cs php swift sh bat ps1 sql vue svelte lua dart r");
add("Fonts", "ttf otf woff woff2 ttc");
add("Programs", "exe dll msi app apk so dylib bin jar wasm deb rpm");
add("Data", "json xml yaml yml toml ini db sqlite parquet log map lock");

export const kindOf = (name: string): Kind => BY_EXT[extensionOf(name)] ?? "Other";

export interface KindTotal {
  kind: Kind;
  files: number;
  size: number;
}

export function totalsByKind(items: FileItem[]): KindTotal[] {
  const map = new Map<Kind, KindTotal>();
  for (const it of items) {
    const k = kindOf(it.path);
    const t = map.get(k) ?? { kind: k, files: 0, size: 0 };
    t.files += 1;
    t.size += it.size;
    map.set(k, t);
  }
  return [...map.values()].sort((a, b) => b.size - a.size);
}

export interface ExtTotal {
  ext: string;
  files: number;
  size: number;
}

export function totalsByExtension(items: FileItem[]): ExtTotal[] {
  const map = new Map<string, ExtTotal>();
  for (const it of items) {
    const e = extensionOf(it.path) || "(none)";
    const t = map.get(e) ?? { ext: e, files: 0, size: 0 };
    t.files += 1;
    t.size += it.size;
    map.set(e, t);
  }
  return [...map.values()].sort((a, b) => b.files - a.files || b.size - a.size);
}

export const largest = (items: FileItem[], n = 20) => [...items].sort((a, b) => b.size - a.size).slice(0, n);

/** Human-readable size: 1,536 → "1.5 KB" (1024-based, as file managers show it). */
export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "—";
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString("en-US")} ${units[i]}`;
}

/* ----------------------------------- duplicates ----------------------------------- */

export interface DupGroup<T> {
  hash: string;
  size: number;
  files: T[];
  /** Space used by every copy after the first. */
  wasted: number;
}

/**
 * Group identical files: only files of the same size are hashed, so most files are never read.
 * Empty files are skipped (they are all "identical" but take no space).
 */
export async function findDuplicates<T extends { size: number }>(
  files: T[],
  hash: (f: T) => Promise<string>,
  onProgress?: (done: number, total: number) => void
): Promise<{ groups: DupGroup<T>[]; hashed: number }> {
  const bySize = new Map<number, T[]>();
  for (const f of files) {
    if (f.size === 0) continue;
    bySize.set(f.size, [...(bySize.get(f.size) ?? []), f]);
  }
  const candidates = [...bySize.values()].filter((g) => g.length > 1);
  const total = candidates.reduce((s, g) => s + g.length, 0);
  let done = 0;
  const groups: DupGroup<T>[] = [];
  for (const g of candidates) {
    const byHash = new Map<string, T[]>();
    for (const f of g) {
      const h = await hash(f);
      byHash.set(h, [...(byHash.get(h) ?? []), f]);
      onProgress?.(++done, total);
    }
    for (const [h, same] of byHash) if (same.length > 1) groups.push({ hash: h, size: same[0].size, files: same, wasted: same[0].size * (same.length - 1) });
  }
  groups.sort((a, b) => b.wasted - a.wasted);
  return { groups, hashed: total };
}

/** CSV with one row per file: group, size, path. Quotes fields as RFC 4180 does. */
export function toCsv(rows: (string | number)[][]): string {
  return rows.map((r) => r.map((c) => (/[",\n\r]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c))).join(",")).join("\r\n");
}
