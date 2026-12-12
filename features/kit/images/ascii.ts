/** Image to ASCII art: average each cell's brightness and pick a character. Pure functions. */
import { luma, type Px } from "./effects";

export const CHARSETS: Record<string, { label: string; chars: string }> = {
  standard: { label: "Standard ( .:-=+*#%@)", chars: " .:-=+*#%@" },
  detailed: { label: "Detailed (70 characters)", chars: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$" },
  blocks: { label: "Unicode blocks ( ░▒▓█)", chars: " ░▒▓█" },
  simple: { label: "Just # and spaces", chars: " #" },
};

export interface AsciiResult {
  lines: string[];
  /** Average colour of each character cell, as #rrggbb, row by row. */
  colors: string[][];
}

/**
 * `cols` characters per line. `aspect` is a character's width / height (about 0.5 for most monospace fonts),
 * so the art isn't stretched. With `invert`, dark areas get dense characters (for light backgrounds).
 */
export function toAscii(s: Px, cols: number, chars: string, invert: boolean, aspect = 0.5): AsciiResult {
  const set = [...chars];
  const n = Math.max(1, Math.min(s.width, Math.round(cols)));
  const cw = s.width / n;
  const ch = cw / aspect;
  const rows = Math.max(1, Math.round(s.height / ch));
  const lines: string[] = [];
  const colors: string[][] = [];
  const hx = (v: number) => Math.round(v).toString(16).padStart(2, "0");
  for (let r = 0; r < rows; r++) {
    let line = "";
    const lc: string[] = [];
    const y0 = Math.floor(r * ch), y1 = Math.max(y0 + 1, Math.min(s.height, Math.floor((r + 1) * ch)));
    for (let c = 0; c < n; c++) {
      const x0 = Math.floor(c * cw), x1 = Math.max(x0 + 1, Math.min(s.width, Math.floor((c + 1) * cw)));
      let sum = 0, cr = 0, cg = 0, cb = 0, cnt = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = (y * s.width + x) * 4;
        const a = s.data[i + 3] / 255;
        // Transparent pixels count as the page background (white when inverted, black otherwise).
        const bg = invert ? 255 : 0;
        const r2 = s.data[i] * a + bg * (1 - a), g2 = s.data[i + 1] * a + bg * (1 - a), b2 = s.data[i + 2] * a + bg * (1 - a);
        sum += luma(r2, g2, b2);
        cr += r2; cg += g2; cb += b2;
        cnt++;
      }
      let t = sum / cnt / 255; // 0 dark … 1 light
      if (invert) t = 1 - t;
      line += set[Math.min(set.length - 1, Math.floor(t * set.length))];
      lc.push(`#${hx(cr / cnt)}${hx(cg / cnt)}${hx(cb / cnt)}`);
    }
    lines.push(line.replace(/\s+$/, (m) => (invert ? "" : m)));
    colors.push(lc);
  }
  return { lines, colors };
}

const esc = (c: string) => (c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === "&" ? "&amp;" : c === '"' ? "&quot;" : c);

/** A standalone HTML file with each character in its own colour (runs of one colour share a span). */
export function asciiHtml(r: AsciiResult, background = "#000000", fontSize = 8): string {
  const body = r.lines
    .map((line, y) => {
      let out = "", cur = "", run = "";
      [...line].forEach((ch, x) => {
        const col = r.colors[y][x];
        if (col !== cur && run) {
          out += `<span style="color:${cur}">${run}</span>`;
          run = "";
        }
        cur = col;
        run += esc(ch);
      });
      if (run) out += `<span style="color:${cur}">${run}</span>`;
      return out;
    })
    .join("\n");
  return `<!DOCTYPE html>\n<html><head><meta charset="utf-8"><title>ASCII art</title></head>\n<body style="margin:0;background:${background}">\n<pre style="font:${fontSize}px/1 monospace;margin:16px">${body}</pre>\n</body></html>\n`;
}
