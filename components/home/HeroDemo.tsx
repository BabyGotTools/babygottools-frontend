"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon from "@/components/common/Icon";
import { FINAL, LOOP_SECONDS, buildTheatreState } from "./heroTimeline";

const FILES = [
  { name: "lease-agreement.pdf", meta: "6 pages · 412 KB" },
  { name: "deposit-receipt.pdf", meta: "1 page · 88 KB" },
  { name: "passport-scan.pdf", meta: "2 pages · 1.3 MB" },
];

type Sequence = { play: (o?: { iterationCount?: number }) => Promise<boolean>; pause: () => void; position: number };

/**
 * The product, shown working: three files merged into one, with the upload
 * counter that matters. Motion is authored as a Theatre.js sequence.
 */
export default function HeroDemo() {
  const root = useRef<HTMLDivElement | null>(null);
  const seq = useRef<Sequence | null>(null);
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const [status, setStatus] = useState<"ready" | "merging" | "done">("done");

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    let io: IntersectionObserver | null = null;
    const unsubs: (() => void)[] = [];
    const q = (name: string) => el.querySelector<HTMLElement>(`[data-part="${name}"]`);

    const start = async () => {
      const core = await import("@theatre/core");
      if (cancelled) return;
      const { getProject, types } = core;
      const project = getProject("BGT Hero", { state: buildTheatreState() });
      const sheet = project.sheet("Hero");

      const bind = (name: string, apply: (v: Record<string, number>) => void) => {
        const props = Object.fromEntries(
          Object.entries(FINAL[name]).map(([k, v]) => [k, types.number(v, { range: [0, 1] })])
        );
        const obj = sheet.object(name, props);
        unsubs.push(obj.onValuesChange((v) => apply(v as Record<string, number>)));
      };

      const showRow = (name: string) => (v: Record<string, number>) => {
        const n = q(name);
        if (!n) return;
        n.style.opacity = String(v.show);
        n.style.transform = `translateY(${(1 - v.show) * 10}px)`;
      };

      bind("file1", showRow("file1"));
      bind("file2", showRow("file2"));
      bind("file3", showRow("file3"));
      bind("result", showRow("result"));
      bind("button", (v) => {
        const b = q("button");
        if (b) b.style.transform = `scale(${1 - v.press * 0.05})`;
      });
      bind("progress", (v) => {
        const bar = q("bar");
        if (bar) bar.style.transform = `scaleX(${v.p})`;
        setStatus(v.p <= 0.001 ? "ready" : v.p >= 0.999 ? "done" : "merging");
      });

      await project.ready;
      if (cancelled) return;
      seq.current = sheet.sequence as unknown as Sequence;

      /* Only run while the frame is on screen */
      io = new IntersectionObserver(([entry]) => {
        if (!seq.current) return;
        if (entry.isIntersecting) {
          setState((s) => {
            if (s !== "paused") seq.current?.play({ iterationCount: Infinity });
            return s === "paused" ? s : "playing";
          });
        } else {
          seq.current.pause();
        }
      });
      io.observe(el);
    };

    /* Load Theatre after the page is interactive, never on the critical path */
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const idle = w.requestIdleCallback
      ? w.requestIdleCallback(() => void start(), { timeout: 1500 })
      : globalThis.setTimeout(() => void start(), 600);

    return () => {
      cancelled = true;
      if (w.cancelIdleCallback) w.cancelIdleCallback(idle as number);
      else globalThis.clearTimeout(idle);
      io?.disconnect();
      seq.current?.pause();
      unsubs.forEach((u) => u());
    };
  }, []);

  const toggle = () => {
    if (!seq.current) return;
    if (state === "playing") {
      seq.current.pause();
      setState("paused");
    } else {
      void seq.current.play({ iterationCount: Infinity });
      setState("playing");
    }
  };

  const statusText = { ready: "3 files ready", merging: "Merging in your browser…", done: "Done in 0.4 s" }[status];

  return (
    <div ref={root} className="app-frame" data-loop-seconds={LOOP_SECONDS}>
      <div className="app-bar">
        <span className="app-dot" />
        <span className="app-dot" />
        <span className="app-dot" />
        <span className="ml-3 text-label-md text-on-surface-variant">Merge PDF</span>
        {state !== "idle" && (
          <button
            type="button"
            onClick={toggle}
            className="icon-btn !w-8 !h-8 ml-auto -mr-2"
            aria-label={state === "playing" ? "Pause the demo" : "Play the demo"}
          >
            <Icon name={state === "playing" ? "pause" : "play_arrow"} size={18} />
          </button>
        )}
      </div>

      <div className="p-5 sm:p-6">
        <ol className="space-y-2" aria-label="Files to merge">
          {FILES.map((f, i) => (
            <li
              key={f.name}
              data-part={`file${i + 1}`}
              className="flex items-center gap-3 rounded-[14px] bg-surface-container-low px-3.5 py-3 shadow-sm will-change-transform"
            >
              <span className="text-label-mono-md font-label-mono-md text-tx-faint w-4">{i + 1}</span>
              <Icon name="picture_as_pdf" size={20} className="text-on-surface-variant" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body-md font-medium">{f.name}</span>
              </span>
              <span className="hidden sm:block text-body-sm text-on-surface-variant whitespace-nowrap">{f.meta}</span>
              <Icon name="drag_indicator" size={18} className="text-tx-faint" />
            </li>
          ))}
        </ol>

        <div className="mt-5 flex items-center gap-4">
          <span data-part="button" className="btn btn-ink pointer-events-none select-none" aria-hidden="true">
            Merge 3 files
          </span>
          <div className="flex-1 min-w-0">
            <div className="h-1.5 rounded-full bg-surface-container-high overflow-hidden">
              <div data-part="bar" className="h-full w-full origin-left rounded-full bg-on-surface" />
            </div>
            <p className="mt-2 text-body-sm text-on-surface-variant" aria-live="off">
              {statusText}
            </p>
          </div>
        </div>

        <div
          data-part="result"
          className="mt-5 flex items-center gap-3 rounded-[14px] bg-mint px-3.5 py-3 text-[#0b3d2a] will-change-transform"
        >
          <Icon name="task_alt" size={20} />
          <span className="min-w-0 flex-1 truncate text-body-md font-medium">lease-agreement-merged.pdf</span>
          <span className="hidden sm:inline text-body-sm whitespace-nowrap">9 pages · 1.8 MB</span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line px-5 sm:px-6 py-3.5 text-body-sm">
        <span className="text-on-surface-variant">
          Sent to a server: <span className="font-mono text-on-surface">0 bytes</span>
        </span>
        <Link href="/tools/merge-pdf" className="link-draw font-medium text-on-surface inline-flex items-center gap-1 min-h-[32px]">
          Try it
          <Icon name="arrow_forward" size={16} />
        </Link>
      </div>
    </div>
  );
}
