/**
 * Draws a laid-out business document into a PDF with pdf-lib. The fonts are passed in as bytes
 * (the page fetches /fonts/Arimo-*.ttf; tests read them from disk), and the same bytes give
 * the measurements, so the PDF matches the preview.
 */
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFImage } from "pdf-lib";
import type { BizDoc } from "./doc";
import { DOC_KINDS } from "./doc";
import { layoutDoc, type Layout } from "./layout";
import { fontMeasure, type FontBytes } from "./measure";
import { pruneFont } from "./prune";

export type { FontBytes };

const hex = (c: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(c);
  const n = m ? parseInt(m[1], 16) : 0;
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

const dataUrlBytes = (url: string) => {
  const b64 = url.slice(url.indexOf(",") + 1);
  if (typeof atob === "function") return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Uint8Array(Buffer.from(b64, "base64"));
};

export async function renderPdf(doc: BizDoc, fonts: FontBytes, layout?: Layout): Promise<Uint8Array> {
  const me = fontMeasure(fonts);
  const lay = layout ?? layoutDoc(doc, me);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const kind = DOC_KINDS[doc.type];
  pdf.setTitle(`${kind.title} ${doc.number}`.trim());
  pdf.setAuthor(doc.from.name.trim() || "");
  pdf.setCreator("Baby Got Tools");
  pdf.setProducer("Baby Got Tools (pdf-lib)");
  // Embed each font with only the outlines this document uses (see prune.ts for why not `subset`).
  const used = { regular: new Set<number>(), bold: new Set<number>() };
  for (const p of lay.pages) for (const o of p.ops) if (o.k === "text") for (const g of me.glyphIds(o.s, o.bold)) used[o.bold ? "bold" : "regular"].add(g);
  const reg: PDFFont = await pdf.embedFont(pruneFont(fonts.regular, used.regular), { subset: false });
  const bold: PDFFont = await pdf.embedFont(pruneFont(fonts.bold, used.bold), { subset: false });
  let logo: PDFImage | null = null;
  if (doc.logo) {
    const bytes = dataUrlBytes(doc.logo.dataUrl);
    logo = doc.logo.kind === "png" ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
  }
  for (const p of lay.pages) {
    const page = pdf.addPage([p.w, p.h]);
    const Y = (y: number) => p.h - y;
    for (const o of p.ops) {
      if (o.k === "text") {
        const font = o.bold ? bold : reg;
        const w = font.widthOfTextAtSize(o.s, o.size);
        const x = o.align === "right" ? o.x - w : o.align === "center" ? o.x - w / 2 : o.x;
        page.drawText(o.s, { x, y: Y(o.y), size: o.size, font, color: hex(o.color) });
      } else if (o.k === "rect") {
        page.drawRectangle({
          x: o.x,
          y: Y(o.y + o.h),
          width: o.w,
          height: o.h,
          ...(o.fill ? { color: hex(o.fill) } : {}),
          ...(o.stroke ? { borderColor: hex(o.stroke), borderWidth: o.lw ?? 1 } : {}),
        });
      } else if (o.k === "line") {
        page.drawLine({ start: { x: o.x1, y: Y(o.y1) }, end: { x: o.x2, y: Y(o.y2) }, thickness: o.w, color: hex(o.color) });
      } else if (o.k === "image" && logo) {
        page.drawImage(logo, { x: o.x, y: Y(o.y + o.h), width: o.w, height: o.h });
      }
    }
  }
  return pdf.save();
}
