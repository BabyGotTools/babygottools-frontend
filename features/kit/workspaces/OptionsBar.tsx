"use client";

import type { KitOption, OptionValues } from "../types";

/** Renders a tool's options as one wrapping row of labelled controls. */
export default function OptionsBar({
  options,
  values,
  onChange,
}: {
  options: KitOption[];
  values: OptionValues;
  onChange: (id: string, value: string | number | boolean) => void;
}) {
  if (options.length === 0) return null;
  return (
    <div className="flex flex-wrap items-end gap-x-5 gap-y-3 rounded-[18px] bg-surface-container-low px-4 py-3 shadow-sm">
      {options.map((o) => {
        const id = `opt-${o.id}`;
        if (o.type === "toggle") {
          return (
            <label key={o.id} htmlFor={id} className="inline-flex items-center gap-2 min-h-[40px] cursor-pointer select-none text-body-sm">
              <input
                id={id}
                type="checkbox"
                className="h-4 w-4 accent-[var(--c-primary)]"
                checked={Boolean(values[o.id])}
                onChange={(e) => onChange(o.id, e.target.checked)}
              />
              {o.label}
            </label>
          );
        }
        return (
          <label key={o.id} htmlFor={id} className="flex flex-col gap-1 text-label-sm text-on-surface-variant">
            {o.label}
            {o.type === "select" ? (
              <select
                id={id}
                value={String(values[o.id])}
                onChange={(e) => onChange(o.id, e.target.value)}
                className="h-10 min-w-[9rem] rounded-xl bg-surface-container-lowest px-3 text-body-sm text-on-surface shadow-sm"
              >
                {o.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id={id}
                type={o.type === "number" ? "number" : "text"}
                inputMode={o.type === "number" ? "decimal" : undefined}
                value={String(values[o.id])}
                min={o.type === "number" ? o.min : undefined}
                max={o.type === "number" ? o.max : undefined}
                step={o.type === "number" ? o.step : undefined}
                placeholder={o.type === "text" ? o.placeholder : undefined}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) =>
                  onChange(o.id, o.type === "number" ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value)
                }
                className={`h-10 rounded-xl bg-surface-container-lowest px-3 text-body-sm text-on-surface shadow-sm ${
                  o.type === "number" ? "w-24" : "w-48"
                }`}
              />
            )}
          </label>
        );
      })}
    </div>
  );
}
