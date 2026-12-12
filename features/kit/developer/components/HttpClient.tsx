"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import { formBody, requestFromForm, toCurl, type ReqModel } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const INPUT =
  "w-full h-11 rounded-xl bg-surface-container-low px-3 text-body-md text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none";
const AREA =
  "w-full rounded-xl bg-surface-container-low p-3 font-mono text-[13px] text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none resize-y";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors disabled:opacity-40";
const LABEL = "block text-label-md font-medium text-on-surface mb-1.5";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];
const TIMEOUT_MS = 30000;

type Result =
  | { status: "idle" }
  | { status: "sending" }
  | { status: "error"; message: string }
  | { status: "done"; code: number; text: string; ms: number; bytes: number; headers: [string, string][]; body: string; url: string; redirected: boolean };

function requestInit(r: ReqModel, signal: AbortSignal): RequestInit {
  const headers = new Headers();
  for (const [k, v] of r.headers) if (!(r.bodyKind === "multipart" && /^content-type$/i.test(k))) headers.append(k, v);
  if (r.basic) headers.set("Authorization", "Basic " + btoa(String.fromCharCode(...new TextEncoder().encode(`${r.basic[0]}:${r.basic[1]}`))));
  let body: BodyInit | undefined;
  if (r.bodyKind === "form") body = formBody(r.fields);
  else if (r.bodyKind === "multipart") {
    const fd = new FormData();
    for (const [k, v] of r.fields) fd.append(k, v);
    body = fd;
  } else if (r.bodyKind !== "none") body = r.body;
  return { method: r.method, headers, body, signal, credentials: "omit", cache: "no-store", redirect: "follow" };
}

function pretty(text: string, type: string): string {
  if (/json/i.test(type) || /^\s*[[{]/.test(text)) {
    try {
      return JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      /* not JSON after all */
    }
  }
  return text;
}

/** Sends a request from the visitor's browser and shows the response. */
export default function HttpClient() {
  const [method, setMethod] = useState("GET");
  const [url, setUrl] = useState("https://jsonplaceholder.typicode.com/todos/1");
  const [headers, setHeaders] = useState("Accept: application/json");
  const [bodyKind, setBodyKind] = useState("json");
  const [body, setBody] = useState('{\n  "title": "Buy milk",\n  "completed": false\n}');
  const [result, setResult] = useState<Result>({ status: "idle" });
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);

  let req: ReqModel | null = null;
  let reqError: string | null = null;
  try {
    /* The body box is hidden for GET and HEAD, so don't send (or warn about) its contents. */
    req = requestFromForm({ method, url, headers, bodyKind: ["GET", "HEAD"].includes(method) ? "none" : bodyKind, body, auth: "none" });
  } catch (e) {
    reqError = (e as Error).message;
  }
  const hasBody = !["GET", "HEAD"].includes(method);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!req) return;
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      c.abort();
    }, TIMEOUT_MS);
    const t0 = performance.now();
    setResult({ status: "sending" });
    try {
      const res = await fetch(req.url, requestInit(req, c.signal));
      const text = await res.text();
      setResult({
        status: "done",
        code: res.status,
        text: res.statusText,
        ms: Math.round(performance.now() - t0),
        bytes: new Blob([text]).size,
        headers: [...res.headers.entries()],
        body: pretty(text, res.headers.get("content-type") ?? ""),
        url: res.url,
        redirected: res.redirected,
      });
    } catch {
      if (c !== ctrl.current) return;
      const insecure = location.protocol === "https:" && /^http:\/\//i.test(req.url);
      setResult({
        status: "error",
        message: timedOut
          ? "No answer after 30 seconds, so the request was stopped."
          : c.signal.aborted
            ? "Cancelled."
            : insecure
              ? "Browsers block plain http:// requests from a secure (https://) page. Use the https:// address, or copy the request as curl and run it in a terminal."
              : "The request couldn't be completed. Usually the server doesn't allow requests from other websites (CORS), the address is wrong, or the server is offline; for security the browser doesn't say which. Copy it as curl to try from a terminal.",
      });
    } finally {
      clearTimeout(timer);
    }
  }

  const tone = result.status === "done" ? (result.code < 300 ? "bg-primary-container text-on-primary-container" : result.code < 400 ? "bg-surface-container-high text-on-surface" : "bg-error-container text-on-error-container") : "";

  return (
    <div className="space-y-4">
      <form onSubmit={send} className={`${CARD} p-5`} aria-label="Request">
        <div className="flex flex-col sm:flex-row gap-2">
          <label className="sm:w-36 shrink-0">
            <span className="sr-only">Method</span>
            <select value={method} onChange={(e) => setMethod(e.target.value)} className={`${INPUT} font-mono`}>
              {METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label className="flex-1 min-w-0">
            <span className="sr-only">URL</span>
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://api.example.com/items" spellCheck={false} className={`${INPUT} font-mono`} />
          </label>
          {result.status === "sending" ? (
            <button type="button" onClick={() => ctrl.current?.abort()} className="h-11 px-5 rounded-xl bg-surface-container-high text-on-surface font-medium">
              Cancel
            </button>
          ) : (
            <button type="submit" disabled={!req} className="h-11 px-5 rounded-xl bg-on-surface text-surface font-medium inline-flex items-center justify-center gap-2 disabled:opacity-40">
              <Icon name="send" size={18} /> Send
            </button>
          )}
        </div>
        {reqError && (
          <p role="alert" className="mt-2 text-body-sm text-error">
            {reqError}
          </p>
        )}

        <div className={`mt-4 grid grid-cols-1 ${hasBody ? "md:grid-cols-2" : ""} gap-4`}>
          <label className="block">
            <span className={LABEL}>Headers</span>
            <textarea value={headers} onChange={(e) => setHeaders(e.target.value)} rows={5} spellCheck={false} placeholder="Name: value, one per line" className={AREA} />
          </label>
          {hasBody && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="http-body" className="text-label-md font-medium text-on-surface">
                  Body
                </label>
                <select value={bodyKind} onChange={(e) => setBodyKind(e.target.value)} aria-label="Body type" className="h-8 rounded-lg bg-surface-container px-2 text-body-sm text-on-surface">
                  <option value="json">JSON</option>
                  <option value="form">Form (URL-encoded)</option>
                  <option value="text">Plain text</option>
                  <option value="none">No body</option>
                </select>
              </div>
              <textarea id="http-body" value={body} onChange={(e) => setBody(e.target.value)} rows={5} spellCheck={false} className={AREA} disabled={bodyKind === "none"} />
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {req && <CopyButton value={toCurl(req)} className={BTN} iconSize={16} label="Copy as curl" />}
          {req?.notes.map((n) => (
            <span key={n} className="text-body-sm text-on-surface-variant">
              {n}
            </span>
          ))}
        </div>
      </form>

      <section className={`${CARD} min-w-0`} aria-label="Response" aria-live="polite">
        <div className="flex flex-wrap items-center gap-3 px-5 py-3 border-b border-line">
          <span className="font-medium text-on-surface">Response</span>
          {result.status === "done" && (
            <>
              <span className={`inline-flex items-center h-7 px-2.5 rounded-full font-mono text-body-sm ${tone}`}>
                {result.code} {result.text}
              </span>
              <span className="text-body-sm text-on-surface-variant tabular-nums">{result.ms} ms</span>
              <span className="text-body-sm text-on-surface-variant tabular-nums">{result.bytes.toLocaleString("en-US")} bytes</span>
              {result.redirected && <span className="text-body-sm text-on-surface-variant">Redirected to {result.url}</span>}
              <span className="ml-auto">
                <CopyButton value={result.body} className={BTN} iconSize={16} label="Copy body" />
              </span>
            </>
          )}
        </div>
        {result.status === "idle" && <p className="px-5 py-8 text-body-md text-tx-faint">Press Send to call the URL. The response appears here.</p>}
        {result.status === "sending" && <p className="px-5 py-8 text-body-md text-on-surface-variant">Waiting for the server…</p>}
        {result.status === "error" && (
          <p role="alert" className="m-5 rounded-xl bg-error-container text-on-error-container px-4 py-3 text-body-md">
            {result.message}
          </p>
        )}
        {result.status === "done" && (
          <div className="p-5 grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4">
            <pre tabIndex={0} aria-label="Response body" className="max-h-[520px] overflow-auto rounded-xl bg-surface-container-low p-4 font-mono text-[13px] leading-relaxed text-on-surface whitespace-pre-wrap break-words">
              {result.body || "(empty body)"}
            </pre>
            <div className="min-w-0">
              <p className="text-label-md font-medium text-on-surface mb-2">Headers you can read</p>
              <dl className="space-y-2">
                {result.headers.map(([k, v]) => (
                  <div key={k}>
                    <dt className="font-mono text-label-sm text-on-surface-variant">{k}</dt>
                    <dd className="font-mono text-[13px] text-on-surface break-all">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
