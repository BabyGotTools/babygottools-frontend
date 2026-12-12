// Functional check of the runtime-heavy Developer tools in a real browser.
// Usage: node scripts/qa/probe-playgrounds.mjs <browser.exe> <baseUrl>
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [, , browserExe, base] = process.argv;
const port = 9334;
const browser = spawn(browserExe, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "bgt-probe-"))}`, "--no-first-run", "--window-size=1440,900", "about:blank"]);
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

const open = async (path) => {
  await send("Page.navigate", { url: base + path });
  for (let i = 0; i < 360; i++) {
    const ready = await ev("!!document.querySelector('[data-tool-ready]')");
    if (ready === true) return;
    if (i % 40 === 0) console.error(`waiting for ${path}: ${await ev("location.href")} ready=${ready}`);
    await sleep(250);
  }
  throw new Error("not ready: " + path);
};
const clickText = (t) => ev(`(() => { const b = [...document.querySelectorAll('main button')].find((x) => x.innerText.trim().endsWith(${JSON.stringify(t)})); if (!b) return false; b.click(); return true; })()`);
const consoleText = () => ev(`document.querySelector('[aria-label="Console output"]')?.innerText ?? ""`);
const setCode = (label, value) =>
  ev(`(() => { const t = document.querySelector('textarea[aria-label=${JSON.stringify(label)}]'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set; set.call(t, ${JSON.stringify(value)}); t.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`);
const results = [];
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);

try {
  await open("/tools/javascript-playground");
  await clickText("Run");
  await sleep(1500);
  let out = await consoleText();
  check("JS playground runs code", /Paid orders: 2/.test(out) && /Revenue: 49\.75/.test(out), out.split("\n").slice(0, 4).join(" | "));
  await setCode("JavaScript code", "await fetch('https://example.com')");
  await clickText("Run");
  await sleep(1200);
  out = await consoleText();
  check("JS playground blocks network", /Network access is turned off/.test(out), out.slice(0, 120));
  await setCode("JavaScript code", "const x = 1;\nnull.boom;");
  await clickText("Run");
  await sleep(1200);
  out = await consoleText();
  check("JS playground maps error lines", /line 2/.test(out), out.slice(0, 160));
  await setCode("JavaScript code", "while (true) {}");
  await clickText("Run");
  const t0 = Date.now();
  const alive = await ev("1 + 1");
  await sleep(6000);
  out = await consoleText();
  check("JS playground stops endless loops", alive === 2 && /Stopped after 5 seconds/.test(out), `page answered in ${Date.now() - t0 > 6500 ? "slow" : "time"}; ${out.slice(0, 80)}`);

  await open("/tools/html-playground");
  await clickText("Run");
  await sleep(1500);
  out = await consoleText();
  check("HTML playground forwards console", /Ready/.test(out), out.slice(0, 80));
  const sandbox = await ev(`document.querySelector('iframe[title="Preview"]')?.getAttribute("sandbox")`);
  check("HTML playground frame is sandboxed without same-origin", sandbox === "allow-scripts", String(sandbox));

  await open("/tools/css-playground");
  await ev(`(() => { const s = document.querySelector('main select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set; set.call(s, "2"); s.dispatchEvent(new Event("change", { bubbles: true })); })()`);
  await sleep(900);
  const doc = await ev(`document.querySelector('iframe[title="Preview"]')?.getAttribute("srcdoc") ?? ""`);
  check("CSS playground loads examples into the preview", /grid-template-columns/.test(doc));

  await open("/tools/code-to-image");
  let spans = 0;
  for (let i = 0; i < 20 && !spans; i++) {
    spans = await ev(`document.querySelectorAll('[class^="cti-"] .hljs-keyword').length`);
    await sleep(250);
  }
  check("Code to Image highlights code", spans > 0, `${spans} keyword spans`);
} catch (e) {
  results.push("FAIL  probe crashed — " + e.message);
}
console.log(results.join("\n"));
ws.close();
browser.kill();
process.exit(results.some((r) => r.startsWith("FAIL")) ? 1 : 0);
