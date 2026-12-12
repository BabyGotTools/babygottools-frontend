/**
 * Lays a business document out as pages of simple drawing operations. Both the on-screen
 * preview (SVG) and the PDF are drawn from the same operations with the same font metrics,
 * so what you see is what you download. Coordinates are PDF points from the top-left corner;
 * text y is the baseline.
 */
import { amountInWords, CURRENCIES } from "../utilities/engines";
import { COLUMN_LABELS, columnsFor, computeTotals, DOC_KINDS, type BizDoc, type ColKey, type Totals } from "./doc";
import { fmtMoney, num, pct } from "./money";

export interface Measure {
  /** Width of `text` in points at `size`. */
  width(text: string, size: number, bold: boolean): number;
  /** Whether the font can draw this character. */
  has(ch: string): boolean;
}

export type Op =
  | { k: "text"; x: number; y: number; s: string; size: number; bold: boolean; color: string; align: "left" | "right" | "center" }
  | { k: "rect"; x: number; y: number; w: number; h: number; fill?: string; stroke?: string; lw?: number }
  | { k: "line"; x1: number; y1: number; x2: number; y2: number; color: string; w: number }
  | { k: "image"; x: number; y: number; w: number; h: number };

export interface Page {
  w: number;
  h: number;
  ops: Op[];
}

export interface Layout {
  pages: Page[];
  totals: Totals;
  /** Characters the PDF font can't draw (they would print as empty boxes). */
  missing: string[];
}

export const PAPER = { a4: { w: 595.28, h: 841.89 }, letter: { w: 612, h: 792 } } as const;

const INK = "#111827";
const MUTED = "#6b7280";
const RULE = "#e5e7eb";
const M = 42;
const FOOTER = 26;

/** Relative luminance of #rrggbb (0 = black, 1 = white). */
function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const ch = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}

/** The accent as #rrggbb (anything else falls back to near-black), plus the text colour that reads on it. */
export function accentPair(accent: string): { fill: string; on: string; text: string } {
  const fill = /^#[0-9a-f]{6}$/i.test(accent.trim()) ? accent.trim() : "#1f2937";
  const L = luminance(fill);
  const onWhite = 1.05 / (L + 0.05);
  // Headings use the accent only when it's dark enough to read on white paper (WCAG 4.5:1).
  return { fill, on: L > 0.179 ? INK : "#ffffff", text: onWhite >= 4.5 ? fill : INK };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-12-12" → "12 Dec 2026" (day-month order reads the same everywhere); other text is kept. */
export function fmtDate(s: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m || +m[2] < 1 || +m[2] > 12) return s.trim();
  return `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}`;
}

const clean = (s: string) => s.replace(/\t/g, " ").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "");

/** Word-wrap to a width; long words are broken by character. Keeps blank lines. */
export function wrap(text: string, maxW: number, size: number, bold: boolean, me: Measure): string[] {
  const out: string[] = [];
  for (const para of clean(text).split(/\r?\n/)) {
    const words = para.split(/ +/).filter((w, i, a) => w || a.length === 1);
    let line = "";
    for (let w of words) {
      const tryLine = line ? `${line} ${w}` : w;
      if (me.width(tryLine, size, bold) <= maxW) {
        line = tryLine;
        continue;
      }
      if (line) out.push(line);
      line = "";
      while (me.width(w, size, bold) > maxW && w.length > 1) {
        let cut = w.length - 1;
        while (cut > 1 && me.width(w.slice(0, cut), size, bold) > maxW) cut--;
        out.push(w.slice(0, cut));
        w = w.slice(cut);
      }
      line = w;
    }
    out.push(line);
  }
  return out;
}

const NUMERIC: ColKey[] = ["qty", "shipped", "hours", "price", "rate", "tax", "amount"];
const FIXED: Partial<Record<ColKey, number>> = { date: 64, code: 72, category: 86, qty: 42, shipped: 50, hours: 44, price: 74, rate: 66, tax: 40, amount: 82 };

export function layoutDoc(doc: BizDoc, me: Measure): Layout {
  const kind = DOC_KINDS[doc.type];
  const totals = computeTotals(doc);
  const { w: PW, h: PH } = PAPER[doc.paper] ?? PAPER.a4;
  const W = PW - 2 * M;
  const LIMIT = PH - M - FOOTER;
  const accent = accentPair(doc.accent);
  const cur = doc.currency;
  const money = (n: number) => fmtMoney(n, cur, me.has);
  const pages: Page[] = [];
  const missing = new Set<string>();
  let ops: Op[] = [];
  let y = M;

  const newPage = () => {
    ops = [];
    pages.push({ w: PW, h: PH, ops });
    y = M;
  };
  newPage();

  const text = (s: string, x: number, yy: number, size: number, o: { bold?: boolean; color?: string; align?: "left" | "right" | "center" } = {}) => {
    const str = clean(s);
    for (const ch of str) if (ch !== " " && !me.has(ch)) missing.add(ch);
    if (str) ops.push({ k: "text", x, y: yy, s: str, size, bold: !!o.bold, color: o.color ?? INK, align: o.align ?? "left" });
  };
  const ensure = (h: number) => {
    if (y + h > LIMIT && y > M) newPage();
  };

  /* ---------- header: logo and sender on the left, title and details on the right ---------- */
  const leftW = W * 0.52;
  const rightX = M + W;
  const rightW = W * 0.44;
  let ly = M;
  if (doc.logo) {
    const s = Math.min(150 / doc.logo.width, 54 / doc.logo.height, 1);
    const lw = doc.logo.width * s;
    const lh = doc.logo.height * s;
    ops.push({ k: "image", x: M, y: ly, w: lw, h: lh });
    ly += lh + 12;
  }
  if (doc.from.name.trim() || doc.from.details.trim()) {
    if (kind.fromLabel !== "From") {
      text(kind.fromLabel.toUpperCase(), M, ly + 8, 7.5, { bold: true, color: MUTED });
      ly += 12;
    }
    for (const l of wrap(doc.from.name, leftW, 12, true, me)) {
      text(l, M, ly + 12, 12, { bold: true });
      ly += 15;
    }
    for (const l of wrap(doc.from.details, leftW, 9, false, me)) {
      text(l, M, ly + 9, 9, { color: MUTED });
      ly += 12.5;
    }
  }

  let ry = M;
  const title = kind.title.toUpperCase();
  text(title, rightX, ry + 20, 20, { bold: true, color: accent.text, align: "right" });
  ry += 30;
  if (kind.stamp) {
    const sw = me.width(kind.stamp, 10, true) + 18;
    ops.push({ k: "rect", x: rightX - sw, y: ry, w: sw, h: 18, stroke: accent.text, lw: 1.2 });
    text(kind.stamp, rightX - sw / 2, ry + 12.5, 10, { bold: true, color: accent.text, align: "center" });
    ry += 28;
  }
  const meta: [string, string][] = [];
  if (doc.number.trim()) meta.push([kind.numberLabel, doc.number.trim()]);
  if (doc.date.trim()) meta.push([kind.dateLabel, fmtDate(doc.date)]);
  if (kind.date2 && doc.date2.trim()) meta.push([kind.date2.label, fmtDate(doc.date2)]);
  if (kind.reference && doc.reference.trim()) meta.push([kind.reference, doc.reference.trim()]);
  if (kind.method && doc.paymentMethod.trim()) meta.push(["Payment method", doc.paymentMethod.trim()]);
  const labelW = Math.min(110, Math.max(...meta.map(([l]) => me.width(l, 9, false)), 0) + 12);
  for (const [label, value] of meta) {
    const lines = wrap(value, rightW - labelW, 9, true, me);
    text(label, rightX - rightW, ry + 9, 9, { color: MUTED });
    lines.forEach((l, i) => text(l, rightX, ry + 9 + i * 12.5, 9, { bold: true, align: "right" }));
    ry += 12.5 * lines.length + 2;
  }
  y = Math.max(ly, ry) + 22;

  /* ---------- parties ---------- */
  const parties: [string, BizDoc["to"]][] = [];
  if (doc.to.name.trim() || doc.to.details.trim()) parties.push([kind.toLabel, doc.to]);
  if ((kind.shipTo === "always" || (kind.shipTo === "optional" && doc.showShipTo)) && (doc.shipTo.name.trim() || doc.shipTo.details.trim()))
    parties.push([kind.shipToLabel ?? "Ship to", doc.shipTo]);
  if (parties.length) {
    const colW = parties.length > 1 ? (W - 24) / 2 : leftW;
    const blocks = parties.map(([label, p]) => ({ label, name: wrap(p.name, colW, 10.5, true, me), details: wrap(p.details, colW, 9, false, me) }));
    const h = Math.max(...blocks.map((b) => 14 + b.name.length * 14 + b.details.length * 12.5));
    ensure(h);
    blocks.forEach((b, i) => {
      const x = M + i * (colW + 24);
      let yy = y;
      text(b.label.toUpperCase(), x, yy + 8, 7.5, { bold: true, color: MUTED });
      yy += 14;
      for (const l of b.name) {
        text(l, x, yy + 10.5, 10.5, { bold: true });
        yy += 14;
      }
      for (const l of b.details) {
        text(l, x, yy + 9, 9, { color: MUTED });
        yy += 12.5;
      }
    });
    y += h + 18;
  }
  if (kind.notice) {
    for (const l of wrap(kind.notice, W, 9, true, me)) {
      ensure(13);
      text(l, M, y + 9, 9, { bold: true, color: MUTED });
      y += 13;
    }
    y += 10;
  }

  /* ---------- items table ---------- */
  const cols = columnsFor(doc);
  const fixed = cols.reduce((s, c) => s + (FIXED[c] ?? 0), 0);
  const widths = cols.map((c) => (c === "description" ? Math.max(110, W - fixed) : FIXED[c]!));
  const scale = Math.min(1, W / widths.reduce((s, x) => s + x, 0));
  const colX: number[] = [];
  widths.forEach((w, i) => colX.push((i ? colX[i - 1] + widths[i - 1] * scale : M)));
  const PAD = 6;
  const label = (c: ColKey) => (c === "code" ? kind.codeLabel : c === "qty" && doc.type === "packing-slip" ? "Ordered" : c === "amount" && doc.type === "expense-report" ? "Amount" : c === "tax" ? `${doc.taxLabel.trim() || "Tax"} %` : COLUMN_LABELS[c]);

  const header = () => {
    ops.push({ k: "rect", x: M, y, w: W, h: 22, fill: accent.fill });
    cols.forEach((c, i) => {
      const right = NUMERIC.includes(c);
      const cw = widths[i] * scale;
      text(label(c), right ? colX[i] + cw - PAD : colX[i] + PAD, y + 14.5, 8, { bold: true, color: accent.on, align: right ? "right" : "left" });
    });
    y += 22;
  };
  ensure(22 + 28);
  header();

  const cell = (c: ColKey, i: number): string => {
    const it = doc.items[i];
    const l = totals.lines[i];
    switch (c) {
      case "date": return fmtDate(it.date);
      case "code": return it.code;
      case "description": return it.description;
      case "category": return it.category;
      case "qty": return it.qty.trim() || !kind.prices ? num(l.qty, 3) : "1";
      case "shipped": return num(l.shipped, 3);
      case "hours": return num(l.qty, 2);
      case "price": return money(l.price);
      case "rate": return money(l.price);
      case "tax": return l.taxRate ? pct(l.taxRate) : "";
      case "amount": return money(l.amount);
    }
  };

  if (!doc.items.length) {
    text("No items yet.", M + PAD, y + 17, 9, { color: MUTED });
    y += 26;
  }
  doc.items.forEach((_, i) => {
    const cellLines = cols.map((c, ci) => wrap(cell(c, i), widths[ci] * scale - 2 * PAD, 9, false, me));
    let start = 0;
    const rows = Math.max(1, ...cellLines.map((l) => l.length));
    while (start < rows) {
      if (y + 12.5 + 2 * PAD > LIMIT) {
        newPage();
        header();
      }
      const fit = Math.max(1, Math.floor((LIMIT - y - 2 * PAD) / 12.5));
      const end = Math.min(rows, start + fit);
      cols.forEach((c, ci) => {
        const right = NUMERIC.includes(c);
        const cw = widths[ci] * scale;
        cellLines[ci].slice(start, end).forEach((l, li) => text(l, right ? colX[ci] + cw - PAD : colX[ci] + PAD, y + PAD + 9 + li * 12.5, 9, { align: right ? "right" : "left" }));
      });
      y += (end - start) * 12.5 + 2 * PAD;
      start = end;
      ops.push({ k: "line", x1: M, y1: y, x2: M + W, y2: y, color: RULE, w: 0.75 });
    }
  });
  y += 14;

  /* ---------- totals ---------- */
  const rows: { label: string; value: string; strong?: boolean; rule?: boolean }[] = [];
  if (doc.type === "packing-slip") {
    rows.push({ label: "Total ordered", value: num(totals.qty, 3) }, { label: "Total shipped", value: num(totals.shipped, 3), strong: true, rule: true });
    if (totals.shipped < totals.qty) rows.push({ label: "To follow", value: num(totals.qty - totals.shipped, 3) });
  } else {
    if (doc.type === "timesheet") rows.push({ label: "Total hours", value: num(totals.hours, 2) });
    const showSub = totals.discount || totals.tax || totals.shipping || doc.type === "timesheet";
    if (showSub) rows.push({ label: "Subtotal", value: money(totals.subtotal) });
    if (totals.discount) rows.push({ label: doc.discountType === "percent" ? `Discount (${pct(Number(doc.discount) || 0)})` : "Discount", value: money(-totals.discount) });
    for (const t of totals.taxes) rows.push({ label: `${t.label} (${pct(t.rate, 3)})`, value: money(t.amount) });
    if (totals.shipping) rows.push({ label: "Shipping", value: money(totals.shipping) });
    rows.push({ label: kind.totalLabel, value: money(totals.total), strong: true, rule: true });
    if (kind.paidLabel && (totals.paid || doc.type === "receipt")) {
      rows.push({ label: kind.paidLabel, value: money(doc.type === "expense-report" ? -totals.paid : totals.paid) });
      if (doc.type !== "receipt" || Math.abs(totals.balance) > 0) rows.push({ label: kind.balanceLabel ?? "Balance", value: money(totals.balance), strong: true });
    }
  }
  const tW = Math.min(250, W * 0.5);
  const tx = M + W - tW;
  const byCat = doc.type === "expense-report" && totals.byCategory.length > 1 ? totals.byCategory : [];
  const tH = rows.reduce((s, r, i) => s + (r.strong ? 20 : 16) + (r.rule && i > 0 ? 10 : 0), 0);
  const catH = byCat.length ? 16 + byCat.length * 14 : 0;
  ensure(Math.max(tH, catH));
  if (byCat.length) {
    let cy = y;
    const cW = W - tW - 30;
    text("BY CATEGORY", M, cy + 8, 7.5, { bold: true, color: MUTED });
    cy += 16;
    for (const c of byCat) {
      text(c.category, M, cy + 9, 9, { color: MUTED });
      text(money(c.amount), M + cW, cy + 9, 9, { align: "right" });
      cy += 14;
    }
  }
  rows.forEach((r, ri) => {
    if (r.rule && ri > 0) {
      y += 4;
      ops.push({ k: "line", x1: tx, y1: y, x2: tx + tW, y2: y, color: accent.text, w: 1 });
      y += 6;
    }
    const size = r.strong ? 11 : 9.5;
    const h = r.strong ? 20 : 16;
    text(r.label, tx, y + size + 2, size, { bold: !!r.strong, color: r.strong ? INK : MUTED });
    text(r.value, tx + tW, y + size + 2, size, { bold: !!r.strong, align: "right" });
    y += h;
  });
  y = Math.max(y, y - tH + catH) + 12;

  if (doc.amountInWords && kind.prices && cur in CURRENCIES && totals.total >= 0) {
    try {
      const words = amountInWords(totals.total.toFixed(2), cur as keyof typeof CURRENCIES);
      const lines = wrap(`Amount in words: ${words}`, W, 9, false, me);
      ensure(lines.length * 12.5);
      for (const l of lines) {
        text(l, M, y + 9, 9, { color: MUTED });
        y += 12.5;
      }
      y += 10;
    } catch {}
  }

  /* ---------- payment details, notes, terms ---------- */
  const section = (heading: string, body: string) => {
    if (!body.trim()) return;
    const lines = wrap(body.trim(), W, 9, false, me);
    ensure(16 + Math.min(lines.length, 3) * 12.5);
    text(heading.toUpperCase(), M, y + 8, 7.5, { bold: true, color: MUTED });
    y += 15;
    for (const l of lines) {
      ensure(12.5);
      text(l, M, y + 9, 9);
      y += 12.5;
    }
    y += 12;
  };
  section(doc.type === "receipt" ? "Payment" : "Payment details", doc.payment);
  section("Notes", doc.notes);
  section("Terms", doc.terms);

  /* ---------- signatures ---------- */
  if (kind.signatures?.length) {
    ensure(56);
    y += 30;
    const sw = (W - 30) / 2;
    kind.signatures.forEach((s, i) => {
      const x = M + i * (sw + 30);
      ops.push({ k: "line", x1: x, y1: y, x2: x + sw, y2: y, color: MUTED, w: 0.75 });
      text(s, x, y + 12, 8, { color: MUTED });
    });
    y += 24;
  }

  /* ---------- footers ---------- */
  const footLabel = [kind.title, doc.number.trim()].filter(Boolean).join(" ");
  pages.forEach((p, i) => {
    ops = p.ops;
    const fy = PH - M + 6;
    ops.push({ k: "line", x1: M, y1: fy - 14, x2: M + W, y2: fy - 14, color: RULE, w: 0.75 });
    text(footLabel, M, fy, 8, { color: MUTED });
    if (pages.length > 1) text(`Page ${i + 1} of ${pages.length}`, M + W, fy, 8, { color: MUTED, align: "right" });
  });

  return { pages, totals, missing: [...missing] };
}

/* ----------------------------------- SVG preview ---------------------------------- */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const r2 = (n: number) => Math.round(n * 100) / 100;

/** One page as an SVG string; `family` must name the same font the measurements came from. */
export function pageSvg(p: Page, family: string, logo?: string): string {
  const parts = p.ops.map((o) => {
    switch (o.k) {
      case "text": {
        const anchor = o.align === "right" ? "end" : o.align === "center" ? "middle" : "start";
        return `<text x="${r2(o.x)}" y="${r2(o.y)}" font-size="${o.size}"${o.bold ? ' font-weight="700"' : ""} fill="${o.color}" text-anchor="${anchor}">${esc(o.s)}</text>`;
      }
      case "rect":
        return `<rect x="${r2(o.x)}" y="${r2(o.y)}" width="${r2(o.w)}" height="${r2(o.h)}" fill="${o.fill ?? "none"}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.lw ?? 1}"` : ""}/>`;
      case "line":
        return `<line x1="${r2(o.x1)}" y1="${r2(o.y1)}" x2="${r2(o.x2)}" y2="${r2(o.y2)}" stroke="${o.color}" stroke-width="${o.w}"/>`;
      case "image":
        return logo ? `<image x="${r2(o.x)}" y="${r2(o.y)}" width="${r2(o.w)}" height="${r2(o.h)}" href="${esc(logo)}" preserveAspectRatio="xMidYMid meet"/>` : "";
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${p.w} ${p.h}" font-family="${esc(family)}" style="font-kerning:none" xml:space="preserve"><rect width="${p.w}" height="${p.h}" fill="#ffffff"/>${parts.join("")}</svg>`;
}
