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

/** Form fields: the option types plus date/time pickers, a multi-line box and a colour picker. */
export type FormField =
  | (KitOption & { hint?: string; suffix?: string; slider?: boolean })
  | { id: string; label: string; type: "date" | "datetime" | "time"; default: string; hint?: string }
  | { id: string; label: string; type: "textarea"; default: string; placeholder?: string; rows?: number; hint?: string }
  | { id: string; label: string; type: "color"; default: string; hint?: string }
  /** Any CSS colour as text (hex, rgb(), hsl(), oklch(), names), with a picker beside it. */
  | { id: string; label: string; type: "colorText"; default: string; hint?: string };

export interface FormResultRow {
  label: string;
  value: string;
  /** The headline answer: shown large. */
  primary?: boolean;
  hint?: string;
}

export interface FormResult {
  results?: FormResultRow[];
  /** A table under the results (amortization schedules, all-unit conversions…). */
  table?: { caption?: string; columns: string[]; rows: string[][] };
  /** Inline SVG we generated ourselves (barcodes, QR codes). */
  svg?: string;
  /** Generated code or text (SQL, a cURL command…), shown in a monospace block with its own Copy button. */
  code?: { label?: string; text: string };
  /** Short message; error marks invalid input. */
  note?: string;
  error?: boolean;
  /** File offered for download. */
  download?: { filename: string; content: string; mime: string };
  /**
   * Live preview of generated CSS, rendered in a sandboxed iframe (no scripts, no same-origin).
   * `bg` is the preview page background (any CSS background); `fonts` lists stylesheet URLs the
   * preview may load (font pairing), allowed by the preview's own Content-Security-Policy.
   */
  preview?: { html: string; css: string; height?: number; bg?: string; fonts?: string[] };
  /** Colour swatches (palettes, conversions); each copies its value when clicked. */
  swatches?: { color: string; label?: string; value?: string }[];
}

/** Fields in → results out (calculators, converters, generators). */
export interface FormToolSpec {
  kind: "form";
  fields: FormField[];
  /** Results are random: show a "New" button. */
  random?: boolean;
  /** Result recomputes every second (clocks, "now"). */
  live?: boolean;
  /** Two field ids whose values a "Swap" button exchanges (converters). */
  swap?: [string, string];
  compute: (values: OptionValues) => FormResult | Promise<FormResult>;
}

/** A tool with its own interface (stopwatch, keypad calculator). `component` names a module in features/kit/<cat>/components. */
export interface ComponentToolSpec {
  kind: "component";
  component: string;
}

export type ToolSpec = TextToolSpec | FormToolSpec | ComponentToolSpec;

export function defaultValues(fields: FormField[] = []): OptionValues {
  return Object.fromEntries(fields.map((f) => [f.id, f.default]));
}

export function defaultOptions(options: KitOption[] = []): OptionValues {
  return Object.fromEntries(options.map((o) => [o.id, o.default]));
}

export function asResult(r: string | TextResult): TextResult {
  return typeof r === "string" ? { output: r } : r;
}
