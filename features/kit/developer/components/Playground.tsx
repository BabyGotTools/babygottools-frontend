"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import DownloadButton from "@/components/tools/DownloadButton";
import CodeArea from "./CodeArea";
import { buildPlaygroundDoc, exportPlaygroundHtml } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors disabled:opacity-40";
const CHIP = "h-8 px-3 rounded-full text-body-sm transition-colors";
const on = "bg-on-surface text-surface";
const off = "bg-surface-container hover:bg-surface-container-high text-on-surface";

type Tab = "html" | "css" | "js";
type Log = { type: string; text: string };
interface Example {
  name: string;
  html: string;
  css: string;
  js?: string;
}

const BASE_CSS = `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, sans-serif;
  background: #f4f1ea;
  color: #1f2328;
}`;

const HTML_EXAMPLE: Example = {
  name: "Counter",
  html: `<main class="card">
  <h1>Hello, playground</h1>
  <p>Edit the HTML, CSS and JavaScript, then press Run.</p>
  <button id="btn">Clicked 0 times</button>
</main>`,
  css: `${BASE_CSS}

.card {
  padding: 28px 32px;
  border-radius: 16px;
  background: white;
  box-shadow: 0 10px 30px rgb(0 0 0 / 0.08);
  max-width: 340px;
}

button {
  font: inherit;
  padding: 10px 16px;
  border: 0;
  border-radius: 999px;
  background: #1f2328;
  color: white;
  cursor: pointer;
}`,
  js: `const btn = document.getElementById("btn");
let count = 0;

btn.addEventListener("click", () => {
  count++;
  btn.textContent = \`Clicked \${count} times\`;
  console.log("Clicked", { count });
});

console.log("Ready");`,
};

const CSS_EXAMPLES: Example[] = [
  {
    name: "Card and button",
    html: `<article class="card">
  <span class="tag">New</span>
  <h2>Weekend in Lisbon</h2>
  <p>Three days of tiled streets, custard tarts and sunsets over the river.</p>
  <a class="button" href="#">See the plan</a>
</article>`,
    css: `${BASE_CSS}

.card {
  width: min(340px, 90vw);
  padding: 24px;
  border-radius: 18px;
  background: white;
  box-shadow: 0 12px 32px rgb(0 0 0 / 0.08);
}

.tag {
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  background: #e8f3ec;
  color: #1d6b45;
}

h2 { margin: 14px 0 6px; }
p { margin: 0 0 18px; line-height: 1.5; color: #57606a; }

.button {
  display: inline-block;
  padding: 10px 18px;
  border-radius: 999px;
  background: #1f2328;
  color: white;
  text-decoration: none;
  transition: transform 0.15s;
}
.button:hover { transform: translateY(-2px); }

@media (max-width: 480px) {
  .card { padding: 18px; }
}`,
  },
  {
    name: "Flexbox centring",
    html: `<div class="row">
  <div class="box">One</div>
  <div class="box">Two</div>
  <div class="box">Three</div>
</div>`,
    css: `${BASE_CSS}

.row {
  display: flex;
  gap: 12px;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
}

.box {
  flex: 0 1 120px;
  padding: 24px 0;
  text-align: center;
  border-radius: 12px;
  background: #1f2328;
  color: white;
}`,
  },
  {
    name: "Responsive grid",
    html: `<section class="grid">
${Array.from({ length: 8 }, (_, i) => `  <div class="tile">${i + 1}</div>`).join("\n")}
</section>`,
    css: `${BASE_CSS}
body { display: block; padding: 24px; }

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 12px;
}

.tile {
  aspect-ratio: 4 / 3;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: #d9e7f5;
  font-size: 22px;
  font-weight: 600;
}`,
  },
  {
    name: "Animation",
    html: `<div class="dots"><span></span><span></span><span></span></div>`,
    css: `${BASE_CSS}

.dots { display: flex; gap: 10px; }
.dots span {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #1f2328;
  animation: bounce 0.9s ease-in-out infinite;
}
.dots span:nth-child(2) { animation-delay: 0.15s; }
.dots span:nth-child(3) { animation-delay: 0.3s; }

@keyframes bounce {
  0%, 100% { transform: translateY(0); opacity: 0.4; }
  50% { transform: translateY(-14px); opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .dots span { animation: none; }
}`,
  },
  {
    name: "Dark mode with variables",
    html: `<div class="panel">
  <h2>Theme colours</h2>
  <p>These colours follow your system's light or dark setting.</p>
</div>`,
    css: `:root {
  --bg: #f6f4ef;
  --text: #1f2328;
  --panel: #ffffff;
  --accent: #1d6b45;
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg: #111318;
    --text: #e8e6e3;
    --panel: #1b1e25;
    --accent: #7ee0a1;
  }
}

body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, sans-serif;
  background: var(--bg);
  color: var(--text);
}

.panel {
  padding: 24px 28px;
  border-radius: 16px;
  background: var(--panel);
  border-left: 4px solid var(--accent);
}`,
  },
];

const WIDTHS: { id: string; label: string; px?: number }[] = [
  { id: "full", label: "Full" },
  { id: "1024", label: "Laptop 1024", px: 1024 },
  { id: "768", label: "Tablet 768", px: 768 },
  { id: "375", label: "Phone 375", px: 375 },
];

function Playground({ mode }: { mode: "html" | "css" }) {
  const start = mode === "html" ? HTML_EXAMPLE : CSS_EXAMPLES[0];
  const [html, setHtml] = useState(start.html);
  const [css, setCss] = useState(start.css);
  const [js, setJs] = useState(start.js ?? "");
  const [ranJs, setRanJs] = useState(start.js ?? "");
  const [tab, setTab] = useState<Tab>(mode === "html" ? "html" : "css");
  const [width, setWidth] = useState("full");
  const [doc, setDoc] = useState(() => buildPlaygroundDoc({ html: start.html, css: start.css, js: start.js ?? "", network: true }));
  const [runKey, setRunKey] = useState(0);
  const [logs, setLogs] = useState<Log[]>([]);
  const [example, setExample] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  const docRef = useRef(doc);
  docRef.current = doc;

  useEffect(() => {
    const t = setTimeout(() => {
      const next = buildPlaygroundDoc({ html, css, js: ranJs, network: true });
      /* Only a real change reloads the preview, so only then is the old console output stale. */
      if (next === docRef.current) return;
      setLogs([]);
      setDoc(next);
    }, 350);
    return () => clearTimeout(t);
  }, [html, css, ranJs]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || !e.data || e.data.__pg !== 1) return;
      setLogs((l) => [...l.slice(-199), { type: String(e.data.type), text: (e.data.args as string[]).join(" ") }]);
    };
    addEventListener("message", onMessage);
    return () => removeEventListener("message", onMessage);
  }, []);

  const run = () => {
    setLogs([]);
    setRanJs(js);
    setDoc(buildPlaygroundDoc({ html, css, js, network: true }));
    setRunKey((k) => k + 1);
  };
  const load = (ex: Example) => {
    setHtml(ex.html);
    setCss(ex.css);
    setJs(ex.js ?? "");
    setRanJs(ex.js ?? "");
    setRunKey((k) => k + 1);
  };

  const tabs: Tab[] = mode === "html" ? ["html", "css", "js"] : ["css", "html"];
  const names: Record<Tab, string> = { html: "HTML", css: "CSS", js: "JavaScript" };
  const value = tab === "html" ? html : tab === "css" ? css : js;
  const setValue = tab === "html" ? setHtml : tab === "css" ? setCss : setJs;
  const jsStale = mode === "html" && js !== ranJs;
  const px = WIDTHS.find((w) => w.id === width)?.px;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4 items-start">
      <section className={`${CARD} p-4 sm:p-5 min-w-0`} aria-label="Code">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1.5" role="tablist" aria-label="Editor">
            {tabs.map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`${CHIP} ${tab === t ? on : off}`}>
                {names[t]}
              </button>
            ))}
          </div>
          {mode === "css" && (
            <label className="ml-auto">
              <span className="sr-only">Example</span>
              <select
                value={example}
                onChange={(e) => {
                  setExample(Number(e.target.value));
                  load(CSS_EXAMPLES[Number(e.target.value)]);
                }}
                className="h-9 rounded-full bg-surface-container px-3 text-body-sm text-on-surface"
              >
                {CSS_EXAMPLES.map((ex, i) => (
                  <option key={ex.name} value={i}>
                    Example: {ex.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div className="mt-3" role="tabpanel" aria-label={names[tab]}>
          <CodeArea value={value} onChange={setValue} label={`${names[tab]} code`} rows={18} onRun={mode === "html" ? run : undefined} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {mode === "html" && (
            <button type="button" onClick={run} className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-body-sm bg-on-surface text-surface font-medium">
              <Icon name="play_arrow" size={18} /> Run
            </button>
          )}
          <button type="button" onClick={() => load(mode === "html" ? HTML_EXAMPLE : CSS_EXAMPLES[example])} className={BTN}>
            <Icon name="restart_alt" size={16} /> Reset
          </button>
          <DownloadButton value={exportPlaygroundHtml({ html, css, js })} filename="playground.html" mime="text/html" className={BTN} iconSize={16} label="Download HTML" />
          <span className="text-body-sm text-tx-faint">
            {jsStale ? "JavaScript changed: press Run (Ctrl+Enter)." : mode === "html" ? "Tab indents; press Esc, then Tab, to move on." : "Changes apply as you type."}
          </span>
        </div>
      </section>

      <section className={`${CARD} min-w-0 overflow-hidden`} aria-label="Preview">
        <div className="flex flex-wrap items-center gap-1.5 px-4 py-3 border-b border-line" role="group" aria-label="Preview width">
          {WIDTHS.map((w) => (
            <button key={w.id} type="button" onClick={() => setWidth(w.id)} aria-pressed={width === w.id} className={`${CHIP} ${width === w.id ? on : off}`}>
              {w.label}
            </button>
          ))}
        </div>
        <div className="overflow-auto bg-surface-container-low">
          <iframe
            key={runKey}
            ref={frame}
            title="Preview"
            sandbox="allow-scripts"
            srcDoc={doc}
            className="block h-[460px] bg-white mx-auto border-0"
            style={{ width: px ? `${px}px` : "100%" }}
          />
        </div>
        {mode === "html" && (
          <div className="border-t border-line">
            <div className="flex items-center justify-between px-4 py-2">
              <span className="text-label-md font-medium text-on-surface">Console</span>
              <button type="button" onClick={() => setLogs([])} disabled={!logs.length} className={`${BTN} !h-8`}>
                Clear
              </button>
            </div>
            <ol className="max-h-[200px] overflow-auto px-4 pb-3 font-mono text-[12px]" aria-live="polite" aria-label="Console output">
              {logs.length ? (
                logs.map((l, i) => (
                  <li key={i} className={`py-1 border-b border-line last:border-b-0 whitespace-pre-wrap break-words ${l.type === "error" ? "text-error" : l.type === "warn" ? "text-tertiary" : "text-on-surface"}`}>
                    {l.text}
                  </li>
                ))
              ) : (
                <li className="py-1 text-tx-faint">console.log output appears here.</li>
              )}
            </ol>
          </div>
        )}
      </section>
    </div>
  );
}

export const HtmlPlayground = () => <Playground mode="html" />;
export const CssPlayground = () => <Playground mode="css" />;
export default HtmlPlayground;
