"use client";

/** Several images loaded into memory, in an order the user can change. */
import { useCallback, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN } from "../../design/components/ui";
import { sampleCanvas } from "./shared";

export interface ListImage {
  id: number;
  name: string;
  bitmap: ImageBitmap | HTMLCanvasElement;
  width: number;
  height: number;
  /** Small data URL for the list. */
  thumb: string;
}

let ids = 1;

function thumbOf(src: CanvasImageSource & { width: number; height: number }): string {
  const k = Math.min(1, 96 / Math.max(src.width, src.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(src.width * k));
  c.height = Math.max(1, Math.round(src.height * k));
  c.getContext("2d")!.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
}

export function useImageList() {
  const [items, setItems] = useState<ListImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const add = useCallback(async (files: File[]) => {
    setBusy(true);
    const got: ListImage[] = [];
    const bad: string[] = [];
    for (const f of files) {
      try {
        const b = await createImageBitmap(f, { imageOrientation: "from-image" });
        got.push({ id: ids++, name: f.name, bitmap: b, width: b.width, height: b.height, thumb: thumbOf(b) });
      } catch {
        bad.push(f.name);
      }
    }
    setError(bad.length ? `Couldn't open ${bad.length === 1 ? bad[0] : `${bad.length} files`}. HEIC and RAW photos usually can't be opened by browsers.` : null);
    setItems((cur) => [...cur, ...got]);
    setBusy(false);
  }, []);

  /** A few made-up images (coloured shapes) so the tool can be tried without files. */
  const samples = useCallback((n = 4) => {
    const palette = ["#2563eb", "#db2777", "#059669", "#d97706", "#7c3aed", "#0891b2"];
    const got: ListImage[] = Array.from({ length: n }, (_, i) => {
      const c = i === 0 ? sampleCanvas(900, 600) : document.createElement("canvas");
      if (i > 0) {
        c.width = [600, 800, 500, 700, 640, 560][i % 6];
        c.height = [600, 500, 750, 450, 640, 700][i % 6];
        const g = c.getContext("2d")!;
        g.fillStyle = palette[i % palette.length];
        g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = "rgba(255,255,255,0.9)";
        g.beginPath();
        g.arc(c.width / 2, c.height / 2, Math.min(c.width, c.height) * 0.28, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = palette[i % palette.length];
        g.font = `700 ${Math.round(Math.min(c.width, c.height) * 0.22)}px Arial, sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(String(i + 1), c.width / 2, c.height / 2);
      }
      return { id: ids++, name: `sample-${i + 1}.png`, bitmap: c, width: c.width, height: c.height, thumb: thumbOf(c) };
    });
    setError(null);
    setItems((cur) => [...cur, ...got]);
  }, []);

  const move = (i: number, d: -1 | 1) =>
    setItems((cur) => {
      const j = i + d;
      if (j < 0 || j >= cur.length) return cur;
      const n = [...cur];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const remove = (id: number) => setItems((cur) => cur.filter((x) => x.id !== id));
  const clear = () => setItems([]);
  return { items, add, samples, move, remove, clear, error, busy };
}

/** The list with thumbnails, order buttons and remove. */
export function ImageListView({ list, max = 200 }: { list: ReturnType<typeof useImageList>; max?: number }) {
  if (!list.items.length) return null;
  return (
    <ul className="divide-y divide-[var(--line)] max-h-[360px] overflow-auto" aria-label="Images in order">
      {list.items.slice(0, max).map((it, i) => (
        <li key={it.id} className="flex items-center gap-3 py-2">
          <span className="w-6 text-right text-label-sm text-tx-faint tabular-nums">{i + 1}</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={it.thumb} alt="" className="h-10 w-10 shrink-0 rounded object-contain bg-surface-container-low" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body-sm text-on-surface">{it.name}</span>
            <span className="block text-label-sm text-on-surface-variant tabular-nums">
              {it.width} × {it.height}
            </span>
          </span>
          <span className="flex shrink-0 gap-1">
            <button type="button" className={`${BTN} !px-2`} aria-label={`Move ${it.name} up`} disabled={i === 0} onClick={() => list.move(i, -1)}>
              <Icon name="arrow_upward" size={16} />
            </button>
            <button type="button" className={`${BTN} !px-2`} aria-label={`Move ${it.name} down`} disabled={i === list.items.length - 1} onClick={() => list.move(i, 1)}>
              <Icon name="arrow_downward" size={16} />
            </button>
            <button type="button" className={`${BTN} !px-2`} aria-label={`Remove ${it.name}`} onClick={() => list.remove(it.id)}>
              <Icon name="close" size={16} />
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
}
