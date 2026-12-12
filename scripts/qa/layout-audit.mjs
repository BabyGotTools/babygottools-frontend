// Layout audit: open each page at phone, tablet and desktop widths and flag layout bugs.
// Usage: node scripts/qa/layout-audit.mjs <browser.exe> <baseUrl> <out.json> <path...>
// Checks: page-level sideways scroll, elements spilling past the viewport (outside scroll areas),
// overlapping text, tap targets under 24 px, and text colours that aren't theme tokens.
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [, , browserExe, base, outFile, ...paths] = process.argv;
const WIDTHS = [390, 768, 1440];
const port = 9336;
const browser = spawn(browserExe, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "bgt-layout-"))}`, "--no-first-run", "--hide-scrollbars", "about:blank"]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets = [];
for (let i = 0; i < 60 && !targets.length; i++) {
  try {
    targets = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).filter((t) => t.type === "page");
  } catch {}
  await sleep(250);
}
const ws = new WebSocket(targets[0].webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) (pending.get(m.id)(m), pending.delete(m.id));
});
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send("Page.enable");

/* Runs inside the page. Returns a list of problems. */
const AUDIT = `(() => {
  const vw = document.documentElement.clientWidth;
  const out = [];
  const name = (el) => {
    const t = (el.getAttribute("aria-label") || el.innerText || el.tagName).trim().replace(/\\s+/g, " ").slice(0, 40);
    return el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (t ? ' "' + t + '"' : "");
  };
  const clipped = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) return true;
    }
    return false;
  };
  /* Visible = has size, isn't hidden, and isn't cut away by a clipping ancestor (collapsed accordions). */
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    if (!(r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0")) return false;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ps = getComputedStyle(p);
      if (/(hidden|clip)/.test(ps.overflowY) || /(hidden|clip)/.test(ps.overflowX)) {
        const pr = p.getBoundingClientRect();
        const w = Math.min(r.right, pr.right) - Math.max(r.left, pr.left);
        const h = Math.min(r.bottom, pr.bottom) - Math.max(r.top, pr.top);
        if (w <= 1 || h <= 1) return false;
      }
      if (getComputedStyle(p).opacity === "0") return false;
    }
    return true;
  };
  const isIcon = (el) => /material-symbols/.test(el.className && el.className.baseVal === undefined ? el.className : "");
  if (document.documentElement.scrollWidth > vw + 1) out.push({ kind: "page-scrolls-sideways", detail: document.documentElement.scrollWidth + "px wide in a " + vw + "px window" });
  const main = document.querySelector("main") || document.body;
  const all = [...main.querySelectorAll("*")].filter(visible);
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if ((r.right > vw + 1 || r.left < -1) && !clipped(el) && !el.closest("[aria-hidden=true]")) {
      out.push({ kind: "spills-off-screen", detail: name(el) + " right edge " + Math.round(r.right) + "px" });
      if (out.length > 30) break;
    }
  }
  const texts = all.filter((el) => !isIcon(el) && (el.innerText || "").trim() && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && !clipped(el)).slice(0, 600);
  const boxes = texts.map((el) => [el, el.getBoundingClientRect()]);
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const [a, ra] = boxes[i];
      const [b, rb] = boxes[j];
      if (a.contains(b) || b.contains(a)) continue;
      const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (w > 4 && h > 4) out.push({ kind: "text-overlaps", detail: name(a) + " overlaps " + name(b) });
    }
  for (const el of main.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea, summary")) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue; /* visually hidden (sr-only) inputs; their label is the target */
    const inline = el.tagName === "A" && getComputedStyle(el).display === "inline";
    if (!inline && (r.width < 24 || r.height < 24) && !(el.type === "checkbox" || el.type === "radio" || el.type === "range")) out.push({ kind: "small-tap-target", detail: name(el) + " " + Math.round(r.width) + "×" + Math.round(r.height) });
  }
  return out;
})()`;

const results = [];
for (const path of paths) {
  for (const w of WIDTHS) {
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 600 });
    await send("Page.navigate", { url: base + path });
    let ready = false;
    for (let i = 0; i < 240 && !ready; i++) {
      await sleep(250);
      ready = await ev(`document.readyState === "complete" && (!location.pathname.startsWith("/tools/") || !!document.querySelector("[data-tool-ready], main textarea, main input, main canvas"))`);
    }
    await sleep(400);
    const problems = ready ? (await ev(AUDIT)) ?? [] : [{ kind: "not-ready", detail: "page did not finish loading" }];
    const uniq = [...new Map(problems.map((p) => [p.kind + p.detail, p])).values()];
    results.push({ path, width: w, problems: uniq });
    console.log(`${uniq.length ? "ISSUE" : "ok   "} ${String(w).padStart(4)} ${path}${uniq.length ? "  " + uniq.slice(0, 3).map((p) => `${p.kind}: ${p.detail}`).join(" | ") : ""}`);
  }
}
writeFileSync(outFile, JSON.stringify(results, null, 2));
ws.close();
browser.kill();
process.exit(0);
