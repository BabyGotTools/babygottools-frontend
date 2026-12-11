/** Client-side contracts for tools built on the shared kit workspaces. */

export type KitOption =
  | { id: string; label: string; type: "select"; options: { value: string; label: string }[]; default: string }
  | { id: string; label: string; type: "toggle"; default: boolean }
  | { id: string; label: string; type: "text"; default: string; placeholder?: string }
  | { id: string; label: string; type: "number"; default: number; min?: number; max?: number; step?: number };

export type OptionValues = Record<string, string | number | boolean>;

export interface Stat {
  label: string;
  value: string | number;
}

export interface TextResult {
  output: string;
  stats?: Stat[];
  /** A short message shown above the output, e.g. "No emails found." */
  note?: string;
  /** Marks the note as an error (invalid input). */
  error?: boolean;
  /** Render as a list with a copy button per item (output is still used for Copy all / Download). */
  items?: { label: string; value: string }[];
}

/** Text in → text out. Covers converters, cleaners, extractors and generators. */
export interface TextToolSpec {
  kind: "text";
  sample: string;
  inputLabel?: string;
  outputLabel?: string;
  placeholder?: string;
  options?: KitOption[];
  /** A second input box (for compare-style tools). */
  second?: { label: string; sample: string; placeholder?: string };
  /** Render output in a monospace font. */
  mono?: boolean;
  /** Download file name (default output.txt). */
  downloadName?: string;
  /** Output is random: show a "New" button that re-runs the tool. */
  random?: boolean;
  /** Generators: the output updates without input (input box hidden). */
  noInput?: boolean;
  /** May be async (e.g. engines loaded on demand); the workspace shows a working state meanwhile. */
  run: (input: string, opts: OptionValues, second: string) => string | TextResult | Promise<string | TextResult>;
}

export type ToolSpec = TextToolSpec;

export function defaultOptions(options: KitOption[] = []): OptionValues {
  return Object.fromEntries(options.map((o) => [o.id, o.default]));
}

export function asResult(r: string | TextResult): TextResult {
  return typeof r === "string" ? { output: r } : r;
}
