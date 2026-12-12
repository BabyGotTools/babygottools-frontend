"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import { parseUserAgent } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors";

type Row = [string, string];
type Info = { sections: [string, Row[]][]; features: [string, boolean][] };

const NOT_SHARED = "Not shared by this browser";
const mq = (q: string) => (typeof matchMedia === "function" ? matchMedia(q).matches : false);

function collect(): Info {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { effectiveType?: string; downlink?: number }; globalPrivacyControl?: boolean; userAgentData?: { brands?: { brand: string; version: string }[]; platform?: string } };
  const ua = parseUserAgent(nav.userAgent);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const off = -new Date().getTimezoneOffset();
  const offStr = `UTC${off >= 0 ? "+" : "-"}${String(Math.floor(Math.abs(off) / 60)).padStart(2, "0")}:${String(Math.abs(off) % 60).padStart(2, "0")}`;
  const brands = nav.userAgentData?.brands?.filter((b) => !/not.?a.?brand/i.test(b.brand)).map((b) => `${b.brand} ${b.version}`).join(", ");
  const scheme = mq("(prefers-color-scheme: dark)") ? "Dark" : "Light";
  const css = (s: string) => typeof CSS !== "undefined" && CSS.supports(s);
  return {
    sections: [
      [
        "Browser",
        [
          ["Browser", `${ua.browser} ${ua.version}`.trim()],
          ["Engine", ua.engine || "Unknown"],
          ["Operating system", `${ua.os} ${ua.osVersion}`.trim()],
          ["Device type", ua.device],
          ...(brands ? ([["Brands (Client Hints)", brands]] as Row[]) : []),
          ["User-Agent", nav.userAgent],
        ],
      ],
      [
        "Screen and window",
        [
          ["Screen", `${screen.width} × ${screen.height} CSS pixels`],
          ["Window (viewport)", `${innerWidth} × ${innerHeight} CSS pixels`],
          ["Pixel density", `${devicePixelRatio}× (${Math.round(screen.width * devicePixelRatio)} × ${Math.round(screen.height * devicePixelRatio)} device pixels)`],
          ["Colour depth", `${screen.colorDepth}-bit`],
          ["Touch points", String(nav.maxTouchPoints ?? 0)],
          ["Orientation", screen.orientation?.type ?? NOT_SHARED],
        ],
      ],
      [
        "Language and region",
        [
          ["Languages", (nav.languages ?? [nav.language]).join(", ")],
          ["Time zone", `${tz} (${offStr})`],
          ["Local time", new Date().toLocaleString()],
        ],
      ],
      [
        "Preferences",
        [
          ["Colour scheme", scheme],
          ["Reduced motion", mq("(prefers-reduced-motion: reduce)") ? "On" : "Off"],
          ["More contrast", mq("(prefers-contrast: more)") ? "On" : "Off"],
          ["Global Privacy Control", nav.globalPrivacyControl ? "On" : "Off or not supported"],
          ["Cookies", nav.cookieEnabled ? "Enabled" : "Blocked"],
        ],
      ],
      [
        "Hardware and network",
        [
          ["CPU threads", nav.hardwareConcurrency ? String(nav.hardwareConcurrency) : NOT_SHARED],
          ["Memory", nav.deviceMemory ? `About ${nav.deviceMemory} GB` : NOT_SHARED],
          ["Online", nav.onLine ? "Yes" : "No"],
          ["Connection", nav.connection?.effectiveType ? `${nav.connection.effectiveType.toUpperCase()}${nav.connection.downlink ? `, about ${nav.connection.downlink} Mbit/s` : ""}` : NOT_SHARED],
        ],
      ],
    ],
    features: [
      ["WebAssembly", typeof WebAssembly === "object"],
      ["Service workers", "serviceWorker" in nav],
      ["Web workers", typeof Worker !== "undefined"],
      ["IndexedDB", typeof indexedDB !== "undefined"],
      ["WebGL 2", (() => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } })()],
      ["WebGPU", "gpu" in nav],
      ["WebRTC", typeof RTCPeerConnection !== "undefined"],
      ["Clipboard API", !!nav.clipboard],
      ["Web Share", "share" in nav],
      ["Notifications", typeof Notification !== "undefined"],
      ["Payment Request", typeof PaymentRequest !== "undefined"],
      ["Speech synthesis", "speechSynthesis" in window],
      ["Gamepad", "getGamepads" in nav],
      ["Web Bluetooth", "bluetooth" in nav],
      ["CSS :has()", css("selector(:has(a))")],
      ["CSS container queries", css("container-type: inline-size")],
      ["CSS nesting", css("selector(&)")],
      ["View transitions", "startViewTransition" in document],
      ["Popover", "popover" in HTMLElement.prototype],
    ],
  };
}

const report = (i: Info) =>
  [
    ...i.sections.map(([title, rows]) => `${title}\n${rows.map(([k, v]) => `  ${k}: ${v}`).join("\n")}`),
    `Supported features\n  ${i.features.filter(([, ok]) => ok).map(([n]) => n).join(", ")}`,
    `Not supported\n  ${i.features.filter(([, ok]) => !ok).map(([n]) => n).join(", ") || "none"}`,
  ].join("\n\n");

/** What this browser reports about itself, with a copyable report. */
export default function BrowserInfo() {
  const [info, setInfo] = useState<Info | null>(null);
  useEffect(() => {
    const update = () => setInfo(collect());
    update();
    addEventListener("resize", update);
    const dark = matchMedia("(prefers-color-scheme: dark)");
    dark.addEventListener("change", update);
    return () => {
      removeEventListener("resize", update);
      dark.removeEventListener("change", update);
    };
  }, []);

  if (!info) return <div className={`${CARD} p-6 text-body-md text-on-surface-variant`}>Reading your browser…</div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-body-md text-on-surface-variant">Everything here was read by this page; nothing was sent anywhere.</p>
        <CopyButton value={report(info)} className={BTN} iconSize={16} label="Copy report" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {info.sections.map(([title, rows]) => (
          <section key={title} className={`${CARD} p-5 min-w-0`} aria-label={title}>
            <h2 className="font-medium text-on-surface">{title}</h2>
            <dl className="mt-3 space-y-2">
              {rows.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-3 border-b border-line pb-2 last:border-b-0">
                  <dt className="text-body-sm text-on-surface-variant">{k}</dt>
                  <dd className={`text-body-sm break-words ${v === NOT_SHARED ? "text-tx-faint" : "text-on-surface"} ${k === "User-Agent" ? "font-mono text-[12px] break-all" : ""}`}>{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <section className={`${CARD} p-5 min-w-0`} aria-label="Features">
          <h2 className="font-medium text-on-surface">Features</h2>
          <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
            {info.features.map(([n, ok]) => (
              <li key={n} className="flex items-center gap-2 text-body-sm">
                <Icon name={ok ? "check_circle" : "cancel"} size={16} className={ok ? "text-primary" : "text-tx-faint"} />
                <span className="sr-only">{ok ? "Supported:" : "Not supported:"}</span>
                <span className={ok ? "text-on-surface" : "text-tx-faint"}>{n}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
