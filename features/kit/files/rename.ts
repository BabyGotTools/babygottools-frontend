/** Batch rename: build new names from a template plus find/replace, case and numbering rules. */

export interface RenameFile {
  name: string;
  /** Last modified time in ms. */
  modified: number;
  size: number;
  /** Folder path inside a dropped folder ("" at the top). */
  folder?: string;
}

export interface RenameRules {
  /** Template for the new name without extension. Tokens: {name} {n} {n:3} {date} {time} {folder} {size}. */
  template: string;
  find: string;
  replace: string;
  regex: boolean;
  matchCase: boolean;
  caseMode: "keep" | "lower" | "upper" | "title" | "kebab" | "snake";
  /** New extension (without dot); "" keeps the original. */
  ext: string;
  extCase: "keep" | "lower" | "upper";
  start: number;
  step: number;
  /** Replace spaces with this ("" leaves them). */
  spaces: string;
}

export const DEFAULT_RULES: RenameRules = {
  template: "{name}",
  find: "",
  replace: "",
  regex: false,
  matchCase: false,
  caseMode: "keep",
  ext: "",
  extCase: "keep",
  start: 1,
  step: 1,
  spaces: "",
};

export function splitName(name: string): { base: string; ext: string } {
  const i = name.lastIndexOf(".");
  if (i <= 0) return { base: name, ext: "" };
  return { base: name.slice(0, i), ext: name.slice(i + 1) };
}

const pad2 = (n: number) => String(n).padStart(2, "0");

function words(s: string): string[] {
  return s
    .replace(/([\p{Ll}\d])(\p{Lu})/gu, "$1 $2")
    .split(/[\s_\-.]+/u)
    .filter(Boolean);
}

function applyCase(s: string, mode: RenameRules["caseMode"]): string {
  switch (mode) {
    case "lower":
      return s.toLocaleLowerCase();
    case "upper":
      return s.toLocaleUpperCase();
    case "title":
      return s.replace(/(^|[\s_\-.(\[])(\p{L})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase());
    case "kebab":
      return words(s).join("-").toLocaleLowerCase();
    case "snake":
      return words(s).join("_").toLocaleLowerCase();
    default:
      return s;
  }
}

/** Characters Windows, macOS or Linux don't allow in file names. */
export const ILLEGAL = /[<>:"/\\|?*\u0000-\u001f]/g;

export interface RenameResult {
  from: string;
  to: string;
  /** Problems with this name: clashes, illegal characters, empty. */
  problems: string[];
}

export class RenameError extends Error {}

export function renameAll(files: RenameFile[], r: RenameRules): RenameResult[] {
  let re: RegExp | null = null;
  if (r.find) {
    try {
      re = r.regex ? new RegExp(r.find, r.matchCase ? "g" : "gi") : new RegExp(r.find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), r.matchCase ? "g" : "gi");
    } catch (e) {
      throw new RenameError(`The search pattern isn't valid: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  const total = files.length;
  const out: RenameResult[] = files.map((f, i) => {
    const { base, ext } = splitName(f.name);
    const n = r.start + i * r.step;
    const dt = new Date(f.modified);
    let name = r.template.replace(/\{(name|n|date|time|folder|size|ext)(?::(\d+))?\}/g, (_, key: string, width?: string) => {
      switch (key) {
        case "name":
          return base;
        case "n": {
          const digits = width ? Number(width) : String(r.start + (total - 1) * r.step).length;
          return String(n).padStart(digits, "0");
        }
        case "date":
          return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
        case "time":
          return `${pad2(dt.getHours())}${pad2(dt.getMinutes())}${pad2(dt.getSeconds())}`;
        case "folder":
          return (f.folder ?? "").split("/").filter(Boolean).pop() ?? "";
        case "size":
          return String(f.size);
        default:
          return ext;
      }
    });
    if (re) name = name.replace(re, r.replace);
    name = applyCase(name, r.caseMode);
    if (r.spaces) name = name.replace(/ +/g, r.spaces);
    name = name.trim();
    let newExt = r.ext ? r.ext.replace(/^\./, "") : ext;
    if (r.extCase === "lower") newExt = newExt.toLowerCase();
    else if (r.extCase === "upper") newExt = newExt.toUpperCase();
    const to = newExt ? `${name}.${newExt}` : name;
    const problems: string[] = [];
    if (!name) problems.push("The new name is empty.");
    if (ILLEGAL.test(to)) problems.push("Contains characters not allowed in file names (< > : \" / \\ | ? *).");
    ILLEGAL.lastIndex = 0;
    if (/[. ]$/.test(to)) problems.push("Ends with a dot or space, which Windows doesn't allow.");
    return { from: f.name, to, problems };
  });
  // Clashes: same name in the same folder, ignoring case (as Windows and macOS do).
  const seen = new Map<string, number[]>();
  out.forEach((o, i) => {
    const key = `${files[i].folder ?? ""}/${o.to.toLowerCase()}`;
    seen.set(key, [...(seen.get(key) ?? []), i]);
  });
  for (const idx of seen.values()) if (idx.length > 1) for (const i of idx) out[i].problems.push(`Same name as ${idx.length - 1} other file${idx.length > 2 ? "s" : ""}.`);
  return out;
}
