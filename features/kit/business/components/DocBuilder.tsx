"use client";

/**
 * One builder for every business document (invoice, quote, receipt…). The form edits a BizDoc;
 * layout.ts lays it out with the real font metrics; the preview draws that layout as SVG and
 * the download draws the same layout into a PDF, so the two always match.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ColorField, ErrorNote, Hint, INPUT, Label, Select, Toggle, downloadBlob } from "../../design/components/ui";
import { CURRENCIES } from "../../utilities/engines";
import {
  blankItem,
  columnsFor,
  currencyOptions,
  DOC_KINDS,
  EXPENSE_CATEGORIES,
  fileName,
  fmtMoney,
  layoutDoc,
  pageSvg,
  sampleDoc,
  type BizDoc,
  type ColKey,
  type DocType,
  type Item,
  type Logo,
  type Party,
} from "../engines";
import { fontMeasure, type FontBytes, type FontMeasure } from "../measure";

const FAMILY = "BGT Document Sans";
const PROFILE_KEY = "bgt-business-profile";
const TEXTAREA = `${INPUT} h-auto py-2.5 leading-relaxed resize-y`;

/** The sender details worth keeping between documents, when the user asks us to. */
type Profile = Pick<BizDoc, "from" | "logo" | "currency" | "accent" | "paper" | "payment" | "taxMode" | "taxRate" | "taxLabel" | "splitTax" | "rate">;
const PROFILE_FIELDS: (keyof Profile)[] = ["from", "logo", "currency", "accent", "paper", "payment", "taxMode", "taxRate", "taxLabel", "splitTax", "rate"];

function readProfile(): Partial<Profile> | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? (JSON.parse(raw) as Partial<Profile>) : null;
  } catch {
    return null;
  }
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Fonts are fetched once per page and shared by the preview (FontFace) and the PDF. */
let fontPromise: Promise<FontBytes> | null = null;
function loadFonts(): Promise<FontBytes> {
  fontPromise ??= (async () => {
    const get = async (f: string) => {
      const r = await fetch(`/fonts/${f}`);
      if (!r.ok) throw new Error("font");
      return new Uint8Array(await r.arrayBuffer());
    };
    const [regular, bold] = await Promise.all([get("Arimo-Regular.ttf"), get("Arimo-Bold.ttf")]);
    const faces = [new FontFace(FAMILY, regular.slice().buffer, { weight: "400" }), new FontFace(FAMILY, bold.slice().buffer, { weight: "700" })];
    await Promise.all(faces.map((f) => f.load()));
    faces.forEach((f) => document.fonts.add(f));
    return { regular, bold };
  })();
  fontPromise.catch(() => (fontPromise = null));
  return fontPromise;
}

/** Read an image file, scale it down to at most 600 px and return it as PNG (or JPEG for photos). */
async function readLogo(file: File): Promise<Logo> {
  if (!/^image\//.test(file.type)) throw new Error("Choose an image file (PNG, JPEG, WebP or SVG).");
  if (file.size > 10 * 1024 * 1024) throw new Error("That image is over 10 MB. Use a smaller logo.");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error("That image couldn't be read."));
      img.src = url;
    });
    const w0 = img.naturalWidth || 300;
    const h0 = img.naturalHeight || 150;
    const s = Math.min(1, 600 / Math.max(w0, h0));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w0 * s));
    canvas.height = Math.max(1, Math.round(h0 * s));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser couldn't process the image.");
    const jpeg = file.type === "image/jpeg";
    if (jpeg) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { dataUrl: canvas.toDataURL(jpeg ? "image/jpeg" : "image/png", 0.9), kind: jpeg ? "jpg" : "png", width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className={`${CARD} p-5`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-body-lg font-medium text-on-surface">{title}</h2>
        {action}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({ id, label, value, onChange, placeholder, type = "text", hint, inputMode, list }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string; hint?: string; inputMode?: "decimal" | "text"; list?: string }) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <input id={id} type={type} className={INPUT} value={value} placeholder={placeholder} inputMode={inputMode} list={list} autoComplete="off" onChange={(e) => onChange(e.target.value)} />
      {hint && <Hint>{hint}</Hint>}
    </div>
  );
}

function Area({ id, label, value, onChange, rows = 3, placeholder, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; rows?: number; placeholder?: string; hint?: string }) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <textarea id={id} rows={rows} className={TEXTAREA} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      {hint && <Hint>{hint}</Hint>}
    </div>
  );
}

function PartyFields({ id, label, party, onChange, namePlaceholder, detailsPlaceholder, hideLegend }: { id: string; label: string; party: Party; onChange: (p: Party) => void; namePlaceholder: string; detailsPlaceholder: string; hideLegend?: boolean }) {
  return (
    <fieldset className="space-y-3">
      <legend className={hideLegend ? "sr-only" : "mb-2 text-label-md font-medium text-on-surface-variant"}>{label}</legend>
      <Field id={`${id}-name`} label="Name" value={party.name} placeholder={namePlaceholder} onChange={(name) => onChange({ ...party, name })} />
      <Area id={`${id}-details`} label="Details" rows={3} value={party.details} placeholder={detailsPlaceholder} onChange={(details) => onChange({ ...party, details })} hint="One per line: address, email, phone, tax number." />
    </fieldset>
  );
}

/** Which item field each column edits, and its label in the form. */
function itemFields(doc: BizDoc): { col: ColKey; key: keyof Item; label: string; wide?: boolean; numeric?: boolean }[] {
  const kind = DOC_KINDS[doc.type];
  const cols = columnsFor(doc).filter((c) => c !== "amount" || doc.type === "expense-report");
  return cols.map((c) => {
    switch (c) {
      case "date": return { col: c, key: "date", label: "Date" };
      case "code": return { col: c, key: "code", label: kind.codeLabel };
      case "description": return { col: c, key: "description", label: "Description", wide: true };
      case "category": return { col: c, key: "category", label: "Category" };
      case "qty": return { col: c, key: "qty", label: doc.type === "packing-slip" ? "Ordered" : "Quantity", numeric: true };
      case "hours": return { col: c, key: "qty", label: "Hours", numeric: true };
      case "shipped": return { col: c, key: "shipped", label: "Shipped", numeric: true };
      case "price": return { col: c, key: "price", label: "Unit price", numeric: true };
      case "rate": return { col: c, key: "price", label: "Rate", numeric: true };
      case "tax": return { col: c, key: "tax", label: `${doc.taxLabel.trim() || "Tax"} %`, numeric: true };
      case "amount": return { col: c, key: "price", label: "Amount", numeric: true };
      default: return { col: c, key: "description", label: c };
    }
  });
}

export default function DocBuilder({ type }: { type: DocType }) {
  const kind = DOC_KINDS[type];
  const uid = `doc-${type}`;
  const [doc, setDoc] = useState<BizDoc>(() => {
    const base = sampleDoc(type, today());
    const p = readProfile();
    return p ? { ...base, ...p, from: p.from ?? base.from, logo: p.logo ?? null } : base;
  });
  const [remember, setRemember] = useState(() => readProfile() !== null);
  const [fonts, setFonts] = useState<{ bytes: FontBytes; me: FontMeasure } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const logoInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    loadFonts()
      .then((bytes) => alive && setFonts({ bytes, me: fontMeasure(bytes) }))
      .catch(() => alive && setError("The document font didn't load. Check your connection and reload the page."));
    return () => {
      alive = false;
    };
  }, []);

  // Keep the remembered details up to date while "Remember" is on.
  useEffect(() => {
    if (!remember) return;
    const p = Object.fromEntries(PROFILE_FIELDS.map((k) => [k, doc[k]]));
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
    } catch {}
  }, [remember, doc]);

  const set = <K extends keyof BizDoc>(k: K, v: BizDoc[K]) => setDoc((d) => ({ ...d, [k]: v }));
  const setItem = (id: string, patch: Partial<Item>) => setDoc((d) => ({ ...d, items: d.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) }));
  const moveItem = (i: number, dir: -1 | 1) =>
    setDoc((d) => {
      const items = [...d.items];
      const j = i + dir;
      if (j < 0 || j >= items.length) return d;
      [items[i], items[j]] = [items[j], items[i]];
      return { ...d, items };
    });

  const layout = useMemo(() => (fonts ? layoutDoc(doc, fonts.me) : null), [doc, fonts]);
  const svgs = useMemo(() => (layout ? layout.pages.map((p) => pageSvg(p, FAMILY, doc.logo?.dataUrl)) : []), [layout, doc.logo]);
  const money = (n: number) => fmtMoney(n, doc.currency);

  const download = async () => {
    if (!fonts || !layout) return;
    setBusy(true);
    setError(null);
    try {
      const { renderPdf } = await import("../pdf");
      const bytes = await renderPdf(doc, fonts.bytes, layout);
      downloadBlob(new Blob([bytes as BlobPart], { type: "application/pdf" }), fileName(doc));
    } catch {
      setError("The PDF couldn't be created. Try removing the logo, or reload the page.");
    } finally {
      setBusy(false);
    }
  };

  const startBlank = () =>
    setDoc((d) => ({
      ...d,
      to: { name: "", details: "" },
      shipTo: { name: "", details: "" },
      items: [blankItem()],
      reference: "",
      discount: "",
      shipping: "",
      paid: "",
      notes: kind.notesDefault.includes(":") ? kind.notesDefault : "",
      ...(remember ? {} : { from: { name: "", details: "" }, payment: "" }),
    }));

  const fields = itemFields(doc);
  const prices = kind.prices;
  const wordsOk = doc.currency in CURRENCIES;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-start">
      {/* ------------------------------ form ------------------------------ */}
      <div className="space-y-5 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={BTN} onClick={startBlank}>
            <Icon name="note_add" size={16} /> Start blank
          </button>
          <button type="button" className={BTN} onClick={() => setDoc({ ...sampleDoc(type, today()), ...(remember ? (readProfile() ?? {}) : {}) })}>
            <Icon name="restart_alt" size={16} /> Example
          </button>
        </div>

        <Section title="Details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id={`${uid}-number`} label={kind.numberLabel} value={doc.number} onChange={(v) => set("number", v)} />
            <Field id={`${uid}-date`} label={kind.dateLabel} type="date" value={doc.date} onChange={(v) => set("date", v)} />
            {kind.date2 && <Field id={`${uid}-date2`} label={kind.date2.label} type="date" value={doc.date2} onChange={(v) => set("date2", v)} />}
            {kind.reference && <Field id={`${uid}-ref`} label={`${kind.reference} (optional)`} value={doc.reference} onChange={(v) => set("reference", v)} />}
            {kind.method && <Field id={`${uid}-method`} label="Payment method" value={doc.paymentMethod} placeholder="Cash, card, bank transfer…" onChange={(v) => set("paymentMethod", v)} />}
            {prices && <Select id={`${uid}-currency`} label="Currency" value={doc.currency} options={currencyOptions()} onChange={(v) => set("currency", v)} />}
            <Select id={`${uid}-paper`} label="Paper size" value={doc.paper} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "US Letter" }]} onChange={(v) => set("paper", v as BizDoc["paper"])} />
          </div>
        </Section>

        <Section title={kind.fromLabel === "From" ? "Your details" : kind.fromLabel}>
          <PartyFields hideLegend id={`${uid}-from`} label={kind.fromLabel} party={doc.from} onChange={(p) => set("from", p)} namePlaceholder={type === "expense-report" ? "Your name" : "Your business name"} detailsPlaceholder={type === "expense-report" ? "Department\nEmployee ID" : "Street address\nCity, postcode\nEmail"} />
          {type !== "expense-report" && (
            <div>
              <span className="block mb-1.5 text-label-md font-medium text-on-surface">Logo (optional)</span>
              <div className="flex flex-wrap items-center gap-3">
                {doc.logo && (
                  <img src={doc.logo.dataUrl} alt="Your logo" className="h-12 max-w-[160px] rounded-lg bg-white object-contain p-1 shadow-[inset_0_0_0_1px_var(--line)]" />
                )}
                <button type="button" className={BTN} onClick={() => logoInput.current?.click()}>
                  <Icon name="image" size={16} /> {doc.logo ? "Change logo" : "Add logo"}
                </button>
                {doc.logo && (
                  <button type="button" className={BTN} onClick={() => set("logo", null)}>
                    <Icon name="close" size={16} /> Remove
                  </button>
                )}
                <input
                  ref={logoInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="sr-only"
                  aria-label="Choose a logo image"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    try {
                      setLogoError(null);
                      set("logo", await readLogo(f));
                    } catch (err) {
                      setLogoError(err instanceof Error ? err.message : "That image couldn't be read.");
                    }
                  }}
                />
              </div>
              {logoError && <p className="mt-2 text-body-sm text-error">{logoError}</p>}
            </div>
          )}
          <Toggle
            id={`${uid}-remember`}
            label="Remember my details on this device"
            checked={remember}
            onChange={(on) => {
              setRemember(on);
              if (!on)
                try {
                  localStorage.removeItem(PROFILE_KEY);
                } catch {}
            }}
          />
          <Hint>Saves your name, address, logo, currency and payment details in this browser only, for your next document.</Hint>
        </Section>

        <Section title={kind.toLabel}>
          <PartyFields hideLegend id={`${uid}-to`} label={kind.toLabel} party={doc.to} onChange={(p) => set("to", p)} namePlaceholder={type === "expense-report" ? "Manager or finance team" : "Customer or company name"} detailsPlaceholder={"Street address\nCity, postcode"} />
          {kind.shipTo === "optional" && <Toggle id={`${uid}-ship`} label={`Add a separate "${kind.shipToLabel}" address`} checked={doc.showShipTo} onChange={(v) => set("showShipTo", v)} />}
          {(kind.shipTo === "always" || (kind.shipTo === "optional" && doc.showShipTo)) && (
            <PartyFields id={`${uid}-shipto`} label={kind.shipToLabel ?? "Ship to"} party={doc.shipTo} onChange={(p) => set("shipTo", p)} namePlaceholder="Name" detailsPlaceholder={"Street address\nCity, postcode"} />
          )}
        </Section>

        <Section
          title={kind.itemNoun}
          action={
            <span className="text-body-sm text-on-surface-variant">
              {doc.items.length} {doc.items.length === 1 ? "line" : "lines"}
            </span>
          }
        >
          {type === "expense-report" && (
            <datalist id={`${uid}-cats`}>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          )}
          <ol className="space-y-3">
            {doc.items.map((it, i) => (
              <li key={it.id} className="rounded-xl bg-surface-container-low p-3 sm:p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-label-md font-medium text-on-surface-variant">Line {i + 1}</span>
                  <div className="flex items-center gap-1">
                    {prices && layout && type !== "expense-report" && <span className="mr-2 text-body-sm font-medium text-on-surface tabular-nums">{money(layout.totals.lines[i]?.amount ?? 0)}</span>}
                    <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-container-high disabled:opacity-30" aria-label={`Move line ${i + 1} up`} disabled={i === 0} onClick={() => moveItem(i, -1)}>
                      <Icon name="arrow_upward" size={18} />
                    </button>
                    <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-container-high disabled:opacity-30" aria-label={`Move line ${i + 1} down`} disabled={i === doc.items.length - 1} onClick={() => moveItem(i, 1)}>
                      <Icon name="arrow_downward" size={18} />
                    </button>
                    <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-container-high" aria-label={`Remove line ${i + 1}`} onClick={() => setDoc((d) => ({ ...d, items: d.items.filter((x) => x.id !== it.id) }))}>
                      <Icon name="delete" size={18} />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {fields.map((f) => (
                    <div key={f.col} className={f.wide ? "col-span-2 sm:col-span-4" : f.col === "date" || f.col === "category" || f.col === "code" ? "col-span-2 sm:col-span-2" : ""}>
                      <Field
                        id={`${uid}-${it.id}-${f.col}`}
                        label={f.label}
                        type={f.col === "date" ? "date" : "text"}
                        inputMode={f.numeric ? "decimal" : "text"}
                        list={f.col === "category" ? `${uid}-cats` : undefined}
                        value={it[f.key]}
                        placeholder={f.col === "rate" && doc.rate ? doc.rate : f.col === "hours" ? "1.5 or 1:30" : f.col === "qty" && prices ? "1" : f.col === "shipped" ? it.qty || "0" : undefined}
                        onChange={(v) => setItem(it.id, { [f.key]: v })}
                      />
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ol>
          <button type="button" className={BTN} onClick={() => setDoc((d) => ({ ...d, items: [...d.items, blankItem()] }))}>
            <Icon name="add" size={16} /> Add line
          </button>
        </Section>

        {(kind.charges || kind.paidLabel || type === "timesheet") && (
          <Section title={type === "expense-report" ? "Advance" : "Tax, discount and payment"}>
            <div className="grid gap-4 sm:grid-cols-2">
              {type === "timesheet" && (
                <>
                  <Field id={`${uid}-rate`} label="Default hourly rate" inputMode="decimal" value={doc.rate} onChange={(v) => set("rate", v)} hint="Used for lines without their own rate." />
                  <Select
                    id={`${uid}-round`}
                    label="Round each entry up to"
                    value={String(doc.rounding)}
                    options={[{ value: "0", label: "No rounding" }, { value: "6", label: "6 minutes (0.1 h)" }, { value: "15", label: "15 minutes" }, { value: "30", label: "30 minutes" }, { value: "60", label: "1 hour" }]}
                    onChange={(v) => set("rounding", Number(v))}
                  />
                </>
              )}
              {kind.charges && (
                <>
                  <Select id={`${uid}-taxmode`} label="Tax" value={doc.taxMode} options={[{ value: "none", label: "No tax" }, { value: "all", label: "One rate for every line" }, { value: "line", label: "A rate per line" }]} onChange={(v) => set("taxMode", v as BizDoc["taxMode"])} />
                  {doc.taxMode !== "none" && <Field id={`${uid}-taxlabel`} label="Tax name" value={doc.taxLabel} placeholder="Tax, VAT, GST, Sales tax" onChange={(v) => set("taxLabel", v)} />}
                  {doc.taxMode === "all" && <Field id={`${uid}-taxrate`} label="Tax rate %" inputMode="decimal" value={doc.taxRate} onChange={(v) => set("taxRate", v)} />}
                  {doc.taxMode !== "none" && (
                    <div className="sm:col-span-2">
                      <Toggle id={`${uid}-split`} label={/^(gst|igst)$/i.test(doc.taxLabel.trim()) ? "Split into CGST and SGST (half each)" : "Split each tax into two equal halves"} checked={doc.splitTax} onChange={(v) => set("splitTax", v)} />
                    </div>
                  )}
                  <Field id={`${uid}-discount`} label="Discount" inputMode="decimal" value={doc.discount} placeholder="0" onChange={(v) => set("discount", v)} hint="Taken off before tax." />
                  <Select id={`${uid}-dtype`} label="Discount is" value={doc.discountType} options={[{ value: "percent", label: "A percentage" }, { value: "amount", label: "An amount" }]} onChange={(v) => set("discountType", v as BizDoc["discountType"])} />
                  <Field id={`${uid}-shipping`} label="Shipping" inputMode="decimal" value={doc.shipping} placeholder="0" onChange={(v) => set("shipping", v)} hint="Added after tax." />
                </>
              )}
              {kind.paidLabel && (
                <Field
                  id={`${uid}-paid`}
                  label={kind.paidLabel}
                  inputMode="decimal"
                  value={doc.paid}
                  placeholder={type === "receipt" ? "Paid in full" : "0"}
                  onChange={(v) => set("paid", v)}
                  hint={type === "receipt" ? "Leave blank if the whole total was paid." : type === "expense-report" ? "Money you were given up front, if any." : "For part-payments and deposits."}
                />
              )}
            </div>
          </Section>
        )}

        <Section title="Notes and look">
          {prices && type !== "expense-report" && type !== "purchase-order" && (
            <Area id={`${uid}-payment`} label={type === "receipt" ? "Payment details (optional)" : "Payment details"} rows={3} value={doc.payment} placeholder={"Bank name\nAccount name\nAccount number / IBAN"} onChange={(v) => set("payment", v)} />
          )}
          <Area id={`${uid}-notes`} label="Notes" rows={2} value={doc.notes} onChange={(v) => set("notes", v)} />
          {type !== "expense-report" && <Area id={`${uid}-terms`} label="Terms" rows={2} value={doc.terms} onChange={(v) => set("terms", v)} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <ColorField id={`${uid}-accent`} label="Accent colour" value={doc.accent} onChange={(v) => set("accent", v)} />
          </div>
          {type !== "expense-report" && type !== "timesheet" && <Toggle id={`${uid}-code`} label={`Show a "${kind.codeLabel}" column`} checked={doc.showCode} onChange={(v) => set("showCode", v)} />}
          {prices && type !== "expense-report" && wordsOk && <Toggle id={`${uid}-words`} label="Write the total in words" checked={doc.amountInWords} onChange={(v) => set("amountInWords", v)} />}
        </Section>
      </div>

      {/* ------------------------------ preview ------------------------------ */}
      <div className="min-w-0 lg:sticky lg:top-20 space-y-3">
        <div className={`${CARD} flex flex-wrap items-center justify-between gap-3 p-4`}>
          <div className="min-w-0">
            {layout && prices ? (
              <>
                <p className="text-label-md text-on-surface-variant">{type === "expense-report" ? "To reimburse" : kind.balanceLabel && layout.totals.paid ? kind.balanceLabel : kind.totalLabel}</p>
                <p className="text-headline-sm font-semibold text-on-surface tabular-nums">{money(kind.balanceLabel && layout.totals.paid ? layout.totals.balance : layout.totals.total)}</p>
              </>
            ) : layout ? (
              <>
                <p className="text-label-md text-on-surface-variant">Items shipped</p>
                <p className="text-headline-sm font-semibold text-on-surface tabular-nums">
                  {layout.totals.shipped.toLocaleString("en-US")} of {layout.totals.qty.toLocaleString("en-US")}
                </p>
              </>
            ) : (
              <p className="text-body-md text-on-surface-variant">Loading the preview…</p>
            )}
          </div>
          <button type="button" className={BTN_PRIMARY} disabled={!layout || busy} onClick={download}>
            <Icon name="download" size={16} /> {busy ? "Creating PDF…" : "Download PDF"}
          </button>
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        {layout && layout.totals.issues.length > 0 && (
          <p role="status" className="rounded-xl bg-surface-container px-4 py-3 text-body-sm text-on-surface">
            Couldn&apos;t read {layout.totals.issues.slice(0, 3).join(", ")}
            {layout.totals.issues.length > 3 ? ` and ${layout.totals.issues.length - 3} more` : ""}. Use numbers like 1250 or 1,250.50; these count as 0 for now.
          </p>
        )}
        {layout && layout.missing.length > 0 && (
          <p role="status" className="rounded-xl bg-surface-container px-4 py-3 text-body-sm text-on-surface">
            The PDF font can&apos;t show {layout.missing.slice(0, 8).join(" ")}
            {layout.missing.length > 8 ? " and others" : ""}. Those characters will be left blank. Latin, Greek and Cyrillic letters and common currency signs work.
          </p>
        )}
        <div className="space-y-3" aria-label={`${kind.title} preview`} role="img">
          {svgs.length === 0 && !error && <div className="aspect-[1/1.414] rounded-xl bg-surface-container-low animate-pulse" />}
          {svgs.map((svg, i) => (
            <div key={i} className="overflow-hidden rounded-xl bg-white shadow-[0_0_0_1px_var(--line),0_6px_20px_-12px_var(--line)] [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
          ))}
        </div>
        {svgs.length > 1 && <p className="text-body-sm text-on-surface-variant">{svgs.length} pages</p>}
      </div>
    </div>
  );
}

export const Invoice = () => <DocBuilder type="invoice" />;
export const Proforma = () => <DocBuilder type="proforma" />;
export const Quote = () => <DocBuilder type="quote" />;
export const Receipt = () => <DocBuilder type="receipt" />;
export const CreditNote = () => <DocBuilder type="credit-note" />;
export const PurchaseOrder = () => <DocBuilder type="purchase-order" />;
export const PackingSlip = () => <DocBuilder type="packing-slip" />;
export const ExpenseReport = () => <DocBuilder type="expense-report" />;
export const Timesheet = () => <DocBuilder type="timesheet" />;
