"use client";

import type { Preset } from "../presets";

/** Safe-area guides drawn over a preview (never part of the exported image). */
export function ZoneOverlay({ preset }: { preset: Preset }) {
  if (!preset.zones.length) return null;
  const { w, h } = preset;
  const stroke = Math.max(2, Math.min(w, h) / 220);
  const font = Math.max(14, Math.min(w, h) / 26);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      {preset.zones.map((z, i) => {
        const covered = z.kind === "covered";
        const color = covered ? "var(--c-error)" : "var(--c-tertiary)";
        const halo = covered ? "var(--c-on-error)" : "var(--c-on-tertiary)";
        const fill = covered ? "color-mix(in srgb, var(--c-error) 25%, transparent)" : "none";
        const text = `${z.label}${z.approximate ? " (approx.)" : ""}`;
        if (z.shape === "circle") {
          return (
            <g key={i}>
              <circle cx={z.x} cy={z.y} r={z.w / 2} style={{ fill, stroke: color }} strokeWidth={stroke} strokeDasharray={`${stroke * 4} ${stroke * 3}`} />
              <text x={z.x} y={z.y - z.w / 2 - font * 0.5} style={{ fill: color, stroke: halo }} fontSize={font} fontFamily="system-ui, sans-serif" textAnchor="middle" paintOrder="stroke" strokeWidth={font / 6}>
                {text}
              </text>
            </g>
          );
        }
        return (
          <g key={i}>
            <rect x={z.x + stroke / 2} y={z.y + stroke / 2} width={z.w - stroke} height={z.h - stroke} style={{ fill, stroke: color }} strokeWidth={stroke} strokeDasharray={`${stroke * 4} ${stroke * 3}`} />
            <text x={z.x + font * 0.6} y={!covered && z.y > font * 1.6 ? z.y - font * 0.45 : z.y + font * 1.4} style={{ fill: color, stroke: halo }} fontSize={font} fontFamily="system-ui, sans-serif" paintOrder="stroke" strokeWidth={font / 6}>
              {text}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** A canvas preview scaled to the column, with the safe-area overlay on top. */
export function Preview({ preset, canvasRef, guides, label }: { preset: Preset; canvasRef: React.RefObject<HTMLCanvasElement | null>; guides: boolean; label: string }) {
  return (
    <div className="relative w-full overflow-hidden rounded-xl bg-surface-container-low shadow-[inset_0_0_0_1px_var(--line)]" style={{ aspectRatio: `${preset.w} / ${preset.h}`, maxHeight: "70vh", marginInline: "auto", maxWidth: `calc(70vh * ${preset.w / preset.h})` }}>
      <canvas ref={canvasRef} width={preset.w} height={preset.h} role="img" aria-label={label} className="block h-full w-full" />
      {guides && <ZoneOverlay preset={preset} />}
    </div>
  );
}
