/**
 * Business documents (invoices, quotes, receipts…): the data model, per-type settings and totals.
 * Pure functions; layout.ts turns a document into pages and pdf.ts into a PDF.
 */
import { parseAmount, roundMoney } from "./money";

export type DocType =
  | "invoice"
  | "proforma"
  | "quote"
  | "receipt"
  | "credit-note"
  | "purchase-order"
  | "packing-slip"
  | "expense-report"
  | "timesheet";

export interface Party {
  name: string;
  /** Address, email, phone, tax number: one per line. */
  details: string;
}

/** Every field is the text the user typed; numbers are parsed when totals are worked out. */
export interface Item {
  id: string;
  date: string;
  code: string;
  description: string;
  category: string;
  /** Quantity; hours for timesheets (1.5, 1:30, 90m). */
  qty: string;
  /** Packing slips: quantity shipped. */
  shipped: string;
  /** Unit price; hourly rate for timesheets (blank = the default rate); amount for expenses. */
  price: string;
  /** Tax rate in % when tax is set per item. */
  tax: string;
}

export interface Logo {
  dataUrl: string;
  kind: "png" | "jpg";
  width: number;
  height: number;
}

export interface BizDoc {
  type: DocType;
  number: string;
  date: string;
  /** Due date, valid until, delivery date… (see DocKind.date2). */
  date2: string;
  /** PO number, original invoice, order number… (see DocKind.reference). */
  reference: string;
  from: Party;
  to: Party;
  shipTo: Party;
  showShipTo: boolean;
  items: Item[];
  currency: string;
  taxMode: "none" | "all" | "line";
  taxRate: string;
  taxLabel: string;
  /** Show each tax as two equal halves (India: CGST + SGST). */
  splitTax: boolean;
  discount: string;
  discountType: "percent" | "amount";
  shipping: string;
  /** Amount paid (invoice), advance (expense report). Receipts: blank = paid in full. */
  paid: string;
  paymentMethod: string;
  notes: string;
  terms: string;
  /** Bank or payment details. */
  payment: string;
  showCode: boolean;
  amountInWords: boolean;
  accent: string;
  paper: "a4" | "letter";
  logo: Logo | null;
  /** Timesheets: default hourly rate and rounding of each entry (minutes, 0 = none). */
  rate: string;
  rounding: number;
}

export type ColKey = "date" | "code" | "description" | "category" | "qty" | "shipped" | "hours" | "price" | "rate" | "tax" | "amount";

export interface DocKind {
  title: string;
  numberLabel: string;
  prefix: string;
  dateLabel: string;
  date2?: { label: string; days: number };
  reference?: string;
  fromLabel: string;
  toLabel: string;
  /** Second address block: "optional" shows a toggle, "always" shows it without one. */
  shipTo?: "optional" | "always";
  shipToLabel?: string;
  /** False = no prices anywhere (packing slip). */
  prices: boolean;
  columns: ColKey[];
  codeLabel: string;
  /** Tax, discount and shipping are offered. */
  charges: boolean;
  paidLabel?: string;
  balanceLabel?: string;
  totalLabel: string;
  stamp?: string;
  signatures?: string[];
  notice?: string;
  method?: boolean;
  notesDefault: string;
  termsDefault: string;
  /** Labels for the items section in the form. */
  itemNoun: string;
}

export const DOC_KINDS: Record<DocType, DocKind> = {
  invoice: {
    title: "Invoice", numberLabel: "Invoice no.", prefix: "INV-", dateLabel: "Invoice date",
    date2: { label: "Due date", days: 14 }, reference: "PO number",
    fromLabel: "From", toLabel: "Bill to", shipTo: "optional", shipToLabel: "Ship to",
    prices: true, columns: ["code", "description", "qty", "price", "tax", "amount"], codeLabel: "Item code", charges: true,
    paidLabel: "Amount paid", balanceLabel: "Balance due", totalLabel: "Total",
    notesDefault: "Thank you for your business.", termsDefault: "Payment is due within 14 days.", itemNoun: "Items",
  },
  proforma: {
    title: "Proforma Invoice", numberLabel: "Proforma no.", prefix: "PF-", dateLabel: "Date",
    date2: { label: "Valid until", days: 30 }, reference: "Your reference",
    fromLabel: "Seller", toLabel: "Buyer", shipTo: "optional", shipToLabel: "Ship to",
    prices: true, columns: ["code", "description", "qty", "price", "tax", "amount"], codeLabel: "HS code", charges: true,
    totalLabel: "Total", notice: "This is a proforma invoice, not a demand for payment.",
    notesDefault: "Country of origin: \nIncoterms: ", termsDefault: "Prices are valid until the date above. A final invoice will be issued on shipment.", itemNoun: "Goods",
  },
  quote: {
    title: "Quote", numberLabel: "Quote no.", prefix: "Q-", dateLabel: "Date",
    date2: { label: "Valid until", days: 30 }, reference: "Project",
    fromLabel: "From", toLabel: "Prepared for", prices: true,
    columns: ["code", "description", "qty", "price", "tax", "amount"], codeLabel: "Item code", charges: true,
    totalLabel: "Total", signatures: ["Accepted by (name and signature)", "Date"],
    notesDefault: "", termsDefault: "This quote is valid until the date above. Prices exclude anything not listed.", itemNoun: "Items",
  },
  receipt: {
    title: "Receipt", numberLabel: "Receipt no.", prefix: "R-", dateLabel: "Date paid", reference: "Invoice no.",
    fromLabel: "Received by", toLabel: "Received from", prices: true,
    columns: ["description", "qty", "price", "tax", "amount"], codeLabel: "Item code", charges: true,
    paidLabel: "Amount paid", balanceLabel: "Balance remaining", totalLabel: "Total", stamp: "PAID", method: true,
    notesDefault: "Thank you for your payment.", termsDefault: "", itemNoun: "Items paid for",
  },
  "credit-note": {
    title: "Credit Note", numberLabel: "Credit note no.", prefix: "CN-", dateLabel: "Date", reference: "Original invoice",
    fromLabel: "From", toLabel: "Credit to", prices: true,
    columns: ["code", "description", "qty", "price", "tax", "amount"], codeLabel: "Item code", charges: true,
    totalLabel: "Total credit",
    notesDefault: "Reason: ", termsDefault: "This amount will be refunded or taken off your next invoice.", itemNoun: "Items credited",
  },
  "purchase-order": {
    title: "Purchase Order", numberLabel: "PO no.", prefix: "PO-", dateLabel: "Order date",
    date2: { label: "Deliver by", days: 7 }, reference: "Quote ref.",
    fromLabel: "Buyer", toLabel: "Supplier", shipTo: "always", shipToLabel: "Deliver to",
    prices: true, columns: ["code", "description", "qty", "price", "tax", "amount"], codeLabel: "SKU", charges: true,
    totalLabel: "Total", signatures: ["Authorised by", "Date"],
    notesDefault: "Please quote the PO number on your invoice and delivery note.", termsDefault: "Payment 30 days from invoice.", itemNoun: "Items ordered",
  },
  "packing-slip": {
    title: "Packing Slip", numberLabel: "Order no.", prefix: "", dateLabel: "Ship date", reference: "Tracking no.",
    fromLabel: "From", toLabel: "Ship to", shipTo: "optional", shipToLabel: "Bill to",
    prices: false, columns: ["code", "description", "qty", "shipped"], codeLabel: "SKU", charges: false,
    totalLabel: "Total", notesDefault: "Please check the contents and contact us within 7 days if anything is missing.", termsDefault: "", itemNoun: "Contents",
  },
  "expense-report": {
    title: "Expense Report", numberLabel: "Report no.", prefix: "EXP-", dateLabel: "Submitted", reference: "Period",
    fromLabel: "Employee", toLabel: "Submitted to", prices: true,
    columns: ["date", "category", "description", "amount"], codeLabel: "Receipt no.", charges: false,
    paidLabel: "Less advance", balanceLabel: "Amount to reimburse", totalLabel: "Total expenses",
    signatures: ["Employee signature", "Approved by"],
    notesDefault: "Receipts attached.", termsDefault: "", itemNoun: "Expenses",
  },
  timesheet: {
    title: "Invoice", numberLabel: "Invoice no.", prefix: "INV-", dateLabel: "Invoice date",
    date2: { label: "Due date", days: 14 }, reference: "Project",
    fromLabel: "From", toLabel: "Bill to", prices: true,
    columns: ["date", "description", "hours", "rate", "tax", "amount"], codeLabel: "Task code", charges: true,
    paidLabel: "Amount paid", balanceLabel: "Balance due", totalLabel: "Total",
    notesDefault: "Thank you for your business.", termsDefault: "Payment is due within 14 days.", itemNoun: "Time entries",
  },
};

export const COLUMN_LABELS: Record<ColKey, string> = {
  date: "Date", code: "Code", description: "Description", category: "Category", qty: "Qty", shipped: "Shipped",
  hours: "Hours", price: "Unit price", rate: "Rate", tax: "Tax", amount: "Amount",
};

export const EXPENSE_CATEGORIES = ["Travel", "Accommodation", "Meals", "Fuel and mileage", "Transport", "Supplies", "Software", "Phone and internet", "Entertainment", "Other"];

/** The columns a document shows, after its optional ones (code, tax) are applied. */
export function columnsFor(doc: Pick<BizDoc, "type" | "showCode" | "taxMode">): ColKey[] {
  return DOC_KINDS[doc.type].columns.filter((c) => (c === "code" ? doc.showCode : c === "tax" ? doc.taxMode === "line" : true));
}

/** "1.5", "1:30", "90m", "2h 15m", "1h" → hours; "" → 0; junk → NaN. */
export function parseHours(s: string): number {
  const t = s.trim().toLowerCase().replace(",", ".");
  if (!t) return 0;
  let m = t.match(/^(\d+):([0-5]?\d)$/);
  if (m) return Number(m[1]) + Number(m[2]) / 60;
  m = t.match(/^(?:(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?)?\s*(?:(\d+(?:\.\d+)?)\s*m(?:in(?:utes?)?)?)?$/);
  if (m && (m[1] || m[2])) return Number(m[1] ?? 0) + Number(m[2] ?? 0) / 60;
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}

/** Hours as h:mm: 1.5 → "1:30". */
export function hm(hours: number): string {
  const mins = Math.round(hours * 60);
  return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, "0")}`;
}

export interface LineCalc {
  qty: number;
  shipped: number;
  price: number;
  amount: number;
  taxRate: number;
}

export interface TaxLine {
  label: string;
  rate: number;
  amount: number;
}

export interface Totals {
  lines: LineCalc[];
  subtotal: number;
  discount: number;
  taxes: TaxLine[];
  tax: number;
  shipping: number;
  total: number;
  paid: number;
  balance: number;
  hours: number;
  qty: number;
  shipped: number;
  byCategory: { category: string; amount: number }[];
  /** Fields that couldn't be read as numbers (they count as 0). */
  issues: string[];
}

export function computeTotals(doc: BizDoc): Totals {
  const kind = DOC_KINDS[doc.type];
  const cur = doc.currency;
  const issues: string[] = [];
  const read = (v: string, what: string, parse: (s: string) => number = parseAmount) => {
    const n = parse(v);
    if (Number.isNaN(n)) {
      issues.push(what);
      return 0;
    }
    return n;
  };
  const defaultRate = doc.type === "timesheet" ? read(doc.rate, "the default hourly rate") : 0;
  const allRate = doc.taxMode === "all" ? read(doc.taxRate, "the tax rate") : 0;
  const step = doc.rounding > 0 ? doc.rounding / 60 : 0;

  const lines: LineCalc[] = doc.items.map((it, i) => {
    const row = `row ${i + 1}`;
    if (doc.type === "expense-report") {
      const amount = roundMoney(read(it.price, `the amount in ${row}`), cur);
      return { qty: 1, shipped: 0, price: amount, amount, taxRate: 0 };
    }
    if (doc.type === "timesheet") {
      let h = read(it.qty, `the hours in ${row}`, parseHours);
      if (step && h > 0) h = Math.ceil(h / step - 1e-9) * step;
      const rate = it.price.trim() ? read(it.price, `the rate in ${row}`) : defaultRate;
      return { qty: h, shipped: 0, price: rate, amount: roundMoney(h * rate, cur), taxRate: doc.taxMode === "line" ? read(it.tax, `the tax in ${row}`) : allRate };
    }
    const qty = it.qty.trim() === "" ? (kind.prices ? 1 : 0) : read(it.qty, `the quantity in ${row}`);
    const shipped = doc.type === "packing-slip" ? (it.shipped.trim() === "" ? qty : read(it.shipped, `the shipped quantity in ${row}`)) : 0;
    const price = kind.prices ? read(it.price, `the price in ${row}`) : 0;
    return { qty, shipped, price, amount: roundMoney(qty * price, cur), taxRate: doc.taxMode === "line" ? read(it.tax, `the tax in ${row}`) : allRate };
  });

  const subtotal = roundMoney(lines.reduce((s, l) => s + l.amount, 0), cur);
  let discount = 0;
  if (kind.charges) {
    const d = read(doc.discount, "the discount");
    discount = doc.discountType === "percent" ? roundMoney((subtotal * Math.min(Math.max(d, 0), 100)) / 100, cur) : roundMoney(Math.min(Math.max(d, 0), Math.max(subtotal, 0)), cur);
  }

  // Tax per rate, on each line's share of the discounted subtotal.
  const taxes: TaxLine[] = [];
  if (kind.charges && doc.taxMode !== "none") {
    const groups = new Map<number, number>();
    for (const l of lines) {
      if (!l.taxRate) continue;
      const share = subtotal ? l.amount - (discount * l.amount) / subtotal : 0;
      groups.set(l.taxRate, (groups.get(l.taxRate) ?? 0) + share);
    }
    const name = doc.taxLabel.trim() || "Tax";
    for (const [rate, base] of [...groups].sort((a, b) => a[0] - b[0])) {
      const amount = roundMoney((base * rate) / 100, cur);
      if (doc.splitTax) {
        const [a, b] = name.toUpperCase() === "GST" || name.toUpperCase() === "IGST" ? ["CGST", "SGST"] : [name, name];
        const first = roundMoney(amount / 2, cur);
        taxes.push({ label: a, rate: rate / 2, amount: first }, { label: b, rate: rate / 2, amount: roundMoney(amount - first, cur) });
      } else taxes.push({ label: name, rate, amount });
    }
  }
  const tax = roundMoney(taxes.reduce((s, t) => s + t.amount, 0), cur);
  const shipping = kind.charges ? roundMoney(read(doc.shipping, "the shipping charge"), cur) : 0;
  const total = roundMoney(subtotal - discount + tax + shipping, cur);
  const paid =
    doc.type === "receipt" && !doc.paid.trim() ? total : kind.paidLabel || doc.type === "receipt" ? roundMoney(read(doc.paid, doc.type === "expense-report" ? "the advance" : "the amount paid"), cur) : 0;

  const cats = new Map<string, number>();
  if (doc.type === "expense-report")
    doc.items.forEach((it, i) => {
      const c = it.category.trim() || "Other";
      cats.set(c, roundMoney((cats.get(c) ?? 0) + lines[i].amount, cur));
    });

  return {
    lines,
    subtotal,
    discount,
    taxes,
    tax,
    shipping,
    total,
    paid,
    balance: roundMoney(total - paid, cur),
    hours: lines.reduce((s, l) => s + (doc.type === "timesheet" ? l.qty : 0), 0),
    qty: lines.reduce((s, l) => s + l.qty, 0),
    shipped: lines.reduce((s, l) => s + l.shipped, 0),
    byCategory: [...cats].map(([category, amount]) => ({ category, amount })),
    issues,
  };
}

/* ------------------------------- New documents -------------------------------- */

let seq = 0;
export const newId = () => `i${Date.now().toString(36)}${(seq++).toString(36)}`;

export function blankItem(): Item {
  return { id: newId(), date: "", code: "", description: "", category: "", qty: "", shipped: "", price: "", tax: "" };
}

const addDays = (ymd: string, days: number) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** A filled-in example, so the preview shows a realistic document straight away. `today` is YYYY-MM-DD. */
export function sampleDoc(type: DocType, today: string): BizDoc {
  const k = DOC_KINDS[type];
  const item = (o: Partial<Item>): Item => ({ ...blankItem(), ...o });
  const items: Record<DocType, Item[]> = {
    invoice: [item({ description: "Website design: home page and 4 inner pages", qty: "1", price: "1200", code: "WEB-01" }), item({ description: "Copywriting (per page)", qty: "5", price: "80", code: "CPY-05" }), item({ description: "Hosting setup", qty: "1", price: "150", code: "HST-01" })],
    proforma: [item({ description: "Cotton T-shirts, assorted sizes", qty: "200", price: "4.5", code: "6109.10" }), item({ description: "Printed tote bags", qty: "150", price: "2.2", code: "4202.22" })],
    quote: [item({ description: "Kitchen cabinet installation", qty: "1", price: "2400" }), item({ description: "Worktop, oak (per metre)", qty: "4.5", price: "180" }), item({ description: "Removal and disposal of old units", qty: "1", price: "250" })],
    receipt: [item({ description: "Yoga class pass (10 sessions)", qty: "1", price: "120" })],
    "credit-note": [item({ description: "Returned: wireless mouse (damaged in transit)", qty: "2", price: "24.99", code: "MS-220" })],
    "purchase-order": [item({ description: "A4 copier paper, 80 gsm (box of 5 reams)", qty: "10", price: "21.5", code: "PAP-A4-80" }), item({ description: "Toner cartridge, black", qty: "4", price: "68", code: "TNR-BK" })],
    "packing-slip": [item({ description: "Ceramic mug, 350 ml, white", qty: "6", shipped: "6", code: "MUG-350-W" }), item({ description: "Teapot, 1 litre", qty: "1", shipped: "1", code: "POT-1L" }), item({ description: "Coasters, set of 4", qty: "2", shipped: "1", code: "CST-4" })],
    "expense-report": [item({ date: addDays(today, -6), category: "Travel", description: "Train to client site (return)", price: "64.40" }), item({ date: addDays(today, -6), category: "Meals", description: "Lunch with client", price: "38.20" }), item({ date: addDays(today, -5), category: "Accommodation", description: "Hotel, 1 night", price: "129" })],
    timesheet: [item({ date: addDays(today, -4), description: "Discovery call and notes", qty: "1:30" }), item({ date: addDays(today, -3), description: "Wireframes", qty: "4" }), item({ date: addDays(today, -2), description: "Revisions after feedback", qty: "2:15" })],
  };
  const fromName: Record<DocType, string> = {
    invoice: "Bright Pixel Studio", proforma: "Northwind Apparel Ltd", quote: "Oak & Hammer Joinery", receipt: "Calm Corner Yoga",
    "credit-note": "Gadget Hub", "purchase-order": "Riverside Dental Clinic", "packing-slip": "Little Kiln Pottery",
    "expense-report": "Sam Taylor", timesheet: "Alex Morgan Design",
  };
  const toName: Record<DocType, string> = {
    invoice: "Greenleaf Cafe", proforma: "Harbour Gifts GmbH", quote: "Jamie Lee", receipt: "Priya Shah", "credit-note": "Chris Walker",
    "purchase-order": "OfficeSupply Co.", "packing-slip": "Maria Rossi", "expense-report": "Finance team, Acme Ltd", timesheet: "Fern & Co.",
  };
  const isExpense = type === "expense-report";
  return {
    type,
    number: isExpense ? "EXP-2026-014" : type === "packing-slip" ? "1042" : `${k.prefix}0042`,
    date: today,
    date2: k.date2 ? addDays(today, k.date2.days) : "",
    reference: type === "expense-report" ? "1–7 of this month" : type === "credit-note" ? "INV-0039" : type === "packing-slip" ? "" : "",
    from: { name: fromName[type], details: isExpense ? "Sales department\nEmployee ID: 2218" : "12 Market Street\nSpringfield, 12345\nhello@example.com" },
    to: { name: toName[type], details: isExpense ? "" : "45 High Road\nRivertown, 67890" },
    shipTo: { name: "", details: "" },
    showShipTo: k.shipTo === "always",
    items: items[type],
    currency: "USD",
    taxMode: k.charges && type !== "receipt" ? "all" : "none",
    taxRate: type === "proforma" ? "0" : "10",
    taxLabel: "Tax",
    splitTax: false,
    discount: "",
    discountType: "percent",
    shipping: "",
    paid: "",
    paymentMethod: type === "receipt" ? "Card" : "",
    notes: k.notesDefault,
    terms: k.termsDefault,
    payment: type === "invoice" || type === "timesheet" ? "Bank: Example Bank\nAccount name: " + fromName[type] + "\nAccount no.: 12345678" : "",
    showCode: type === "proforma" || type === "purchase-order" || type === "packing-slip",
    amountInWords: false,
    accent: "#1f2937",
    paper: "a4",
    logo: null,
    rate: "60",
    rounding: 0,
  };
}

/** A safe file name for the download: "Invoice INV-0042.pdf". */
export function fileName(doc: BizDoc): string {
  const base = `${DOC_KINDS[doc.type].title} ${doc.number}`.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim();
  return `${base || "document"}.pdf`;
}
