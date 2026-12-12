"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import CodeArea from "./CodeArea";
import { CODE_BACKGROUNDS, CODE_THEMES, codeThemeCss } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const INPUT =
  "w-full h-10 rounded-xl bg-surface-container-low px-3 text-body-sm text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors disabled:opacity-40";
const LABEL = "block text-label-md font-medium text-on-surface mb-1.5";

const LANGS: [string, string][] = [
  ["javascript", "JavaScript"], ["typescript", "TypeScript"], ["python", "Python"], ["json", "JSON"], ["xml", "HTML / XML"], ["css", "CSS"], ["sql", "SQL"],
  ["bash", "Bash"], ["go", "Go"], ["rust", "Rust"], ["java", "Java"], ["kotlin", "Kotlin"], ["swift", "Swift"], ["c", "C"], ["cpp", "C++"],
  ["csharp", "C#"], ["php", "PHP"], ["ruby", "Ruby"], ["yaml", "YAML"], ["markdown", "Markdown"],
];

/* Explicit imports, so only these 20 languages are bundled. */
const LOADERS: Record<string, () => Promise<{ default: unknown }>> = {
  javascript: () => import("highlight.js/lib/languages/javascript"),
  typescript: () => import("highlight.js/lib/languages/typescript"),
  python: () => import("highlight.js/lib/languages/python"),
  json: () => import("highlight.js/lib/languages/json"),
  xml: () => import("highlight.js/lib/languages/xml"),
  css: () => import("highlight.js/lib/languages/css"),
  sql: () => import("highlight.js/lib/languages/sql"),
  bash: () => import("highlight.js/lib/languages/bash"),
  go: () => import("highlight.js/lib/languages/go"),
  rust: () => import("highlight.js/lib/languages/rust"),
  java: () => import("highlight.js/lib/languages/java"),
  kotlin: () => import("highlight.js/lib/languages/kotlin"),
  swift: () => import("highlight.js/lib/languages/swift"),
  c: () => import("highlight.js/lib/languages/c"),
  cpp: () => import("highlight.js/lib/languages/cpp"),
  csharp: () => import("highlight.js/lib/languages/csharp"),
  php: () => import("highlight.js/lib/languages/php"),
  ruby: () => import("highlight.js/lib/languages/ruby"),
  yaml: () => import("highlight.js/lib/languages/yaml"),
  markdown: () => import("highlight.js/lib/languages/markdown"),
};

const SAMPLE = `async function getUser(id: string): Promise<User> {
  const res = await fetch(\`/api/users/\${id}\`);
  if (!res.ok) throw new Error(\`Request failed: \${res.status}\`);
  return res.json(); // typed by the caller
}`;

type Hljs = typeof import("highlight.js/lib/core").default;

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Turn code into a styled, highlighted image (PNG download or clipboard). */
export default function CodeToImage() {
  const [code, setCode] = useState(SAMPLE);
  const [lang, setLang] = useState("auto");
  const [themeId, setThemeId] = useState("midnight");
  const [bgId, setBgId] = useState("ocean");
  const [padding, setPadding] = useState(48);
  const [fontSize, setFontSize] = useState(15);
  const [lineNumbers, setLineNumbers] = useState(false);
  const [chrome, setChrome] = useState(true);
  const [title, setTitle] = useState("user.ts");
  const [hljs, setHljs] = useState<Hljs | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const core = (await import("highlight.js/lib/core")).default;
      const mods = await Promise.all(LANGS.map(([id]) => LOADERS[id]()));
      LANGS.forEach(([id], i) => {
        if (!core.getLanguage(id)) core.registerLanguage(id, mods[i].default as Parameters<Hljs["registerLanguage"]>[1]);
      });
      if (alive) setHljs(() => core);
    })().catch(() => alive && setMessage("Syntax colours couldn't load; the image is shown without them."));
    return () => {
      alive = false;
    };
  }, []);

  const theme = CODE_THEMES.find((t) => t.id === themeId)!;
  const bg = CODE_BACKGROUNDS.find((b) => b.id === bgId)!;
  const { html, detected } = useMemo(() => {
    if (!hljs) return { html: escapeHtml(code), detected: "" };
    if (lang === "auto") {
      const r = hljs.highlightAuto(code, LANGS.map(([id]) => id));
      return { html: r.value, detected: r.language ?? "" };
    }
    return { html: hljs.highlight(code, { language: lang, ignoreIllegals: true }).value, detected: lang };
  }, [hljs, code, lang]);
  const lines = code.split("\n").length;

  async function render(): Promise<Blob> {
    const html2canvas = (await import("html2canvas")).default;
    const canvas = await html2canvas(frame.current!, { backgroundColor: null, scale: 2, logging: false });
    return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
  }
  const download = async () => {
    setBusy("download");
    setMessage(null);
    try {
      const blob = await render();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${(title.trim() || "code").replace(/[^\w.-]+/g, "-")}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch {
      setMessage("The image couldn't be created. Try a smaller snippet.");
    } finally {
      setBusy(null);
    }
  };
  const copy = async () => {
    setBusy("copy");
    setMessage(null);
    try {
      const blob = await render();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setMessage("Image copied. Paste it into your slides or post.");
    } catch {
      setMessage("This browser didn't allow copying images. Use Download instead.");
    } finally {
      setBusy(null);
    }
  };

  const scope = `.cti-${theme.id}`;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] gap-4 items-start">
      <section className={`${CARD} p-5 space-y-4`} aria-label="Settings">
        <div>
          <span className={LABEL}>Code</span>
          <CodeArea value={code} onChange={setCode} label="Code" rows={9} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={LABEL}>Language</span>
            <select value={lang} onChange={(e) => setLang(e.target.value)} className={INPUT}>
              <option value="auto">Detect{detected && lang === "auto" ? ` (${LANGS.find(([id]) => id === detected)?.[1] ?? detected})` : ""}</option>
              {LANGS.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={LABEL}>File name</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Optional" className={INPUT} />
          </label>
          <label>
            <span className={LABEL}>Colours</span>
            <select value={themeId} onChange={(e) => setThemeId(e.target.value)} className={INPUT}>
              {CODE_THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.dark ? "dark" : "light"})
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={LABEL}>Background</span>
            <select value={bgId} onChange={(e) => setBgId(e.target.value)} className={INPUT}>
              {CODE_BACKGROUNDS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={LABEL}>Padding: {padding}px</span>
            <input type="range" min={0} max={96} step={8} value={padding} onChange={(e) => setPadding(Number(e.target.value))} className="w-full accent-[var(--c-primary)]" />
          </label>
          <label>
            <span className={LABEL}>Text size: {fontSize}px</span>
            <input type="range" min={11} max={22} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full accent-[var(--c-primary)]" />
          </label>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <label className="flex items-center gap-2 text-body-md text-on-surface cursor-pointer">
            <input type="checkbox" checked={chrome} onChange={(e) => setChrome(e.target.checked)} className="h-4 w-4 accent-[var(--c-primary)]" />
            Window frame
          </label>
          <label className="flex items-center gap-2 text-body-md text-on-surface cursor-pointer">
            <input type="checkbox" checked={lineNumbers} onChange={(e) => setLineNumbers(e.target.checked)} className="h-4 w-4 accent-[var(--c-primary)]" />
            Line numbers
          </label>
        </div>
      </section>

      <section className={`${CARD} min-w-0`} aria-label="Image preview">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-line">
          <span className="font-medium text-on-surface">Preview</span>
          <div className="flex gap-1.5">
            <button type="button" onClick={copy} disabled={!!busy} className={BTN}>
              <Icon name="content_copy" size={16} /> {busy === "copy" ? "Copying…" : "Copy image"}
            </button>
            <button type="button" onClick={download} disabled={!!busy} className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-body-sm bg-on-surface text-surface font-medium disabled:opacity-40">
              <Icon name="download" size={16} /> {busy === "download" ? "Saving…" : "Download PNG"}
            </button>
          </div>
        </div>
        {message && (
          <p role="status" className="mx-5 mt-3 rounded-xl bg-surface-container px-3 py-2 text-body-sm text-on-surface-variant">
            {message}
          </p>
        )}
        <div className="p-5 overflow-auto [background-image:repeating-conic-gradient(var(--line)_0_25%,transparent_0_50%)] [background-size:16px_16px]">
          <style>{codeThemeCss(scope, theme)}</style>
          <div ref={frame} className="inline-block min-w-full" style={{ background: bg.css, padding }}>
            <div
              className={`cti-${theme.id} rounded-xl overflow-hidden`}
              style={{ background: theme.bg, boxShadow: bg.id === "none" ? "none" : "0 20px 50px rgb(0 0 0 / 0.35)" }}
            >
              {chrome && (
                <div className="relative flex items-center gap-2 px-4 pt-3.5 pb-1">
                  {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
                    <span key={c} className="h-3 w-3 rounded-full" style={{ background: c }} />
                  ))}
                  {title && (
                    <span className="absolute inset-x-0 text-center text-[12px] font-mono pointer-events-none" style={{ color: theme.comment }}>
                      {title}
                    </span>
                  )}
                </div>
              )}
              <div className="flex px-5 py-4 font-mono" style={{ fontSize, lineHeight: 1.6 }}>
                {lineNumbers && (
                  <span aria-hidden="true" className="select-none pr-4 text-right" style={{ color: theme.comment, opacity: 0.7 }}>
                    {Array.from({ length: lines }, (_, i) => (
                      <span key={i} className="block">
                        {i + 1}
                      </span>
                    ))}
                  </span>
                )}
                <pre className="m-0 whitespace-pre" style={{ font: "inherit", color: theme.fg }}>
                  <code dangerouslySetInnerHTML={{ __html: html || " " }} />
                </pre>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
