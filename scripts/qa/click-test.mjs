// Browser QA: open each page, check it rendered, click every button, report JS errors.
// Usage: node scripts/qa/click-test.mjs <browser.exe> <baseUrl> <out.json> <path...>
// On Windows Git Bash run with MSYS_NO_PATHCONV=1 so "/tools/x" is not rewritten.
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [, , browserExe, base, outFile, ...paths] = process.argv;
const port = 9333;
const browser = spawn(browserExe, [
  "--headless=new",
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), "bgt-qa-"))}`,
  "--no-first-run",
  "--disable-extensions",
  "--window-size=1440,900",
  "about:blank",
]);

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
const events = [];
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  } else if (m.method) events.push(m);
});
const send = (method, params = {}) =>
  new Promise((res) => {
    const i = ++id;
    pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const evaluate = async (expression) =>
  (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;

await send("Runtime.enable");
await send("Page.enable");
await send("Log.enable");

const INSPECT_AND_CLICK = `(async () => {
  const errs = [];
  window.addEventListener("error", (e) => errs.push(String(e.message)));
  window.addEventListener("unhandledrejection", (e) => errs.push("rejection: " + String(e.reason && (e.reason.message || e.reason))));
  window.open = () => null; window.alert = () => {}; window.confirm = () => true; window.prompt = () => null;
  HTMLInputElement.prototype.click = function () {};
  const is404 = /could not be found|404/i.test(document.title) || !!document.querySelector("h1")?.textContent?.match(/not found/i);
  // Tool pages load their workspace lazily: wait until it renders (or fails), up to 25 s.
  const isTool = location.pathname.startsWith("/tools/");
  let workspaceReady = !isTool;
  for (let i = 0; isTool && i < 100; i++) {
    if (document.querySelector('main [data-tool-ready], main textarea, main input, main canvas, main [role=alert], main [role=timer]') && !document.querySelector('main [aria-busy=true]')) { workspaceReady = true; break; }
    await new Promise((r) => setTimeout(r, 250));
  }
  if (!workspaceReady) errs.push("workspace did not render within 25 s");
  const alerts = [...document.querySelectorAll("main [role=alert]")].map((a) => a.textContent.trim()).filter(Boolean);
  const h1 = document.querySelector("h1")?.textContent?.trim() || "";
  const label = (b) => (b.getAttribute("aria-label") || b.innerText || b.title || "").replace(/\\s+/g, " ").trim().slice(0, 50);
  const visible = (b) => { const r = b.getBoundingClientRect(); const s = getComputedStyle(b); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  // Destructive buttons (Clear, Reset, Remove) go last so they do not disable the others first.
  const late = (b) => /clear|reset|remove all|delete/i.test(label(b)) ? 1 : 0;
  const buttons = [...document.querySelectorAll("main button, header button")]
    .filter((b) => !b.disabled && visible(b))
    .sort((a, b) => late(a) - late(b));
  const failures = [];
  let clicked = 0;
  for (const b of buttons) {
    if (!b.isConnected || b.disabled || !visible(b)) continue;
    const before = errs.length;
    const name = label(b);
    try { b.click(); } catch (e) { errs.push(String(e.message)); }
    clicked++;
    await new Promise((r) => setTimeout(r, 300));
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    if (errs.length > before) failures.push({ button: name, errors: errs.slice(before) });
  }
  if (!workspaceReady) failures.push({ button: "(workspace)", errors: ["workspace did not render within 25 s"] });
  return { h1, is404, alerts, clicked, failures };
})()`;

const report = [];
for (const path of paths) {
  events.length = 0;
  await send("Page.navigate", { url: base + path });
  await sleep(3500);
  const loadErrors = events
    .filter(
      (e) =>
        e.method === "Runtime.exceptionThrown" ||
        (e.method === "Runtime.consoleAPICalled" && e.params.type === "error") ||
        (e.method === "Log.entryAdded" && e.params.entry.level === "error")
    )
    .map((e) =>
      (
        e.params.exceptionDetails?.exception?.description ||
        e.params.exceptionDetails?.text ||
        e.params.args?.map((a) => a.value ?? a.description).join(" ") ||
        e.params.entry?.text ||
        ""
      ).slice(0, 240)
    )
    // Next dev-mode HMR/devtools noise is not a page error.
    .filter((m) => !/webpack-hmr|__nextjs|Download the React DevTools/i.test(m));
  let res;
  try {
    res = await evaluate(INSPECT_AND_CLICK);
  } catch (e) {
    res = { h1: "", is404: false, alerts: [], clicked: 0, failures: [{ button: "(script)", errors: [String(e)] }] };
  }
  const ok = res && !res.is404 && !res.alerts.length && !res.failures.length && !loadErrors.length;
  report.push({ path, ok, loadErrors, ...res });
  process.stdout.write(`${ok ? "ok   " : "ISSUE"} ${path}  h1="${res?.h1 ?? ""}" buttons=${res?.clicked ?? 0}${res?.is404 ? " 404" : ""}${res?.alerts?.length ? " alert=" + res.alerts[0] : ""}${loadErrors.length ? " loadErrors=" + loadErrors.length : ""}${res?.failures?.length ? " clickErrors=" + res.failures.length : ""}\n`);
}
writeFileSync(outFile, JSON.stringify(report, null, 2));
ws.close();
browser.kill();
process.exit(0);
