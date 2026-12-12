/** Currency list and formatting shared by the Business calculators and documents. */

/** ISO 4217 codes offered in the currency pickers, most used first. */
export const CURRENCY_CODES = [
  "USD", "EUR", "GBP", "INR", "AUD", "CAD", "JPY", "CNY", "CHF", "SGD", "AED", "SAR", "ZAR", "NZD", "HKD",
  "SEK", "NOK", "DKK", "PLN", "CZK", "HUF", "BRL", "MXN", "KRW", "TRY", "NGN", "KES", "EGP", "PHP", "IDR",
  "MYR", "THB", "VND", "PKR", "BDT", "LKR", "NPR", "ILS", "UAH",
] as const;

/** Currencies with no minor unit in everyday use. */
const ZERO_DECIMALS = new Set(["JPY", "KRW", "VND", "HUF", "IDR"]);

export function currencyDigits(cur: string): number {
  return ZERO_DECIMALS.has(cur) ? 0 : 2;
}

/** Locale used to group digits: Indian grouping (12,34,567) for rupees, otherwise international. */
export function currencyLocale(cur: string): string {
  return cur === "INR" ? "en-IN" : "en-US";
}

/**
 * Format money. `hasGlyph` lets the PDF fall back to the currency code when its font
 * can't draw the symbol (฿, ৳); "none" prints just the number.
 */
export function fmtMoney(n: number, cur = "USD", hasGlyph?: (ch: string) => boolean): string {
  if (!Number.isFinite(n)) return "—";
  const digits = currencyDigits(cur);
  if (cur === "none")
    return (n < 0 ? "−" : "") + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const make = (display: "symbol" | "code") =>
    new Intl.NumberFormat(currencyLocale(cur), { style: "currency", currency: cur, currencyDisplay: display, minimumFractionDigits: digits, maximumFractionDigits: digits })
      .format(Math.abs(n))
      .replace(/ /g, " ");
  let s = make("symbol");
  if (hasGlyph && [...s].some((ch) => !hasGlyph(ch))) s = make("code");
  return (n < 0 ? "−" : "") + s;
}

export function currencyOptions(): { value: string; label: string }[] {
  return CURRENCY_CODES.map((c) => {
    let sym = c as string;
    try {
      sym = new Intl.NumberFormat(currencyLocale(c), { style: "currency", currency: c, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value ?? c;
    } catch {}
    return { value: c, label: sym === c ? c : `${c} (${sym})` };
  });
}

/** Round to the currency's minor unit (cents), avoiding 1.005 → 1.00 float errors. */
export function roundMoney(n: number, cur = "USD"): number {
  const f = 10 ** currencyDigits(cur);
  // toPrecision(12) turns 100.49999999999999 (1.005 × 100) back into 100.5 before rounding.
  const scaled = Number((Math.abs(n) * f).toPrecision(12));
  return (Math.sign(n) * Math.round(scaled)) / f;
}

/** Percent with up to `d` decimals, trailing zeros removed: 12.5%. */
export function pct(n: number, d = 2): string {
  if (!Number.isFinite(n)) return "—";
  return `${n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: d })}%`;
}

/** Plain number with grouping: 12,345.6. */
export function num(n: number, d = 2): string {
  if (!Number.isFinite(n)) return "—";
  return `${n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: d })}`;
}

/** Parse a user-typed amount: "1,234.50", "$99", " 12 " → number; "" → 0; junk → NaN. */
export function parseAmount(s: string | number): number {
  if (typeof s === "number") return s;
  // Only a leading currency sign or an upper-case code (USD, Rs) is ignored; words are not numbers.
  const t = s.trim().replace(/[,\s_]/g, "").replace(/^(?:Rs\.?|[A-Z]{1,3}\$?|[$€£¥₹₩₦₱₺₽₫₪₴₸₿])/, "").replace("−", "-");
  if (!t) return 0;
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
}
