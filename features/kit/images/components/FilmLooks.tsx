"use client";

import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD, ErrorNote, Hint, Slider } from "../../design/components/ui";
import { mix, type Px } from "../effects";
import { LOOKS, lookById } from "../registry";
import { ExportBar, ImageDrop, PxView, SizeNote, canvasFromPx, drawToCanvas, pxFromCanvas, useSingleImage } from "./shared";

const applyLook = (src: Px, id: string, strength: number) => {
  const look = lookById(id);
  return look ? mix(src, look.apply(src), strength / 100) : src;
};

/** One-click film looks (Noir, Warm, Matte…) with a strength slider. */
export default function FilmLooks() {
  const { img, error, busy, load, sample, clear } = useSingleImage();
  const [look, setLook] = useState("matte");
  const [strength, setStrength] = useState(100);
  const [showOriginal, setShowOriginal] = useState(false);

  const thumbs = useMemo(() => {
    if (!img) return null;
    const k = Math.min(1, 220 / Math.max(img.preview.width, img.preview.height));
    const small = pxFromCanvas(drawToCanvas(canvasFromPx(img.preview), img.preview.width * k, img.preview.height * k));
    return LOOKS.map((l) => ({ id: l.id, label: l.label, px: l.apply(small) }));
  }, [img]);

  const [preview, setPreview] = useState<Px | null>(null);
  useEffect(() => {
    if (!img) return setPreview(null);
    const t = setTimeout(() => setPreview(applyLook(img.preview, look, strength)), 40);
    return () => clearTimeout(t);
  }, [img, look, strength]);

  return (
    <div className="space-y-5">
      {!img && <ImageDrop onFile={load} onSample={sample} />}
      {busy && <p className="text-body-md text-on-surface-variant">Opening the image…</p>}
      {error && <ErrorNote>{error}</ErrorNote>}
      {img && preview && thumbs ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
          <section className={`${CARD} p-5 space-y-5`} aria-label="Looks">
            <div role="radiogroup" aria-label="Film look" className="grid grid-cols-3 gap-2">
              {thumbs.map((t) => (
                <button key={t.id} type="button" role="radio" aria-checked={look === t.id} onClick={() => setLook(t.id)} className={`rounded-xl p-1.5 text-left transition-colors ${look === t.id ? "bg-surface-container-high shadow-[inset_0_0_0_2px_var(--c-on-surface)]" : "hover:bg-surface-container"}`}>
                  <PxView px={t.px} label={`${t.label} preview`} className="!max-h-20 w-full object-cover" />
                  <span className="mt-1 block text-label-sm text-on-surface truncate">{t.label}</span>
                </button>
              ))}
            </div>
            <Slider id="fl-strength" label="Strength" value={strength} min={0} max={100} suffix="%" onChange={setStrength} />
            <ExportBar name={`${img.name.replace(/\.[^.]+$/, "")}-${look}`} defaultFormat="jpeg" render={() => canvasFromPx(applyLook(img.full, look, strength))} />
          </section>
          <section className={`${CARD} p-3 sm:p-5 space-y-4 min-w-0`} aria-label="Preview">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SizeNote img={img} />
              <div className="flex flex-wrap gap-2">
                <button type="button" className={BTN} aria-pressed={showOriginal} onClick={() => setShowOriginal((v) => !v)}>
                  <Icon name="compare" size={16} />
                  {showOriginal ? "Showing original" : "Show original"}
                </button>
                <button type="button" className={BTN} onClick={clear}>
                  <Icon name="swap_horiz" size={16} />
                  Change image
                </button>
              </div>
            </div>
            <PxView px={showOriginal ? img.preview : preview} label={showOriginal ? "Original image" : `Image with the ${lookById(look)?.label} look`} />
            {img.scale < 1 && <Hint>The preview is scaled down; the download is made at full size.</Hint>}
          </section>
        </div>
      ) : null}
    </div>
  );
}
