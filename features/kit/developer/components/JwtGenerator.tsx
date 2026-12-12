"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import CopyButton from "@/components/tools/CopyButton";
import { JWT_ALGS, b64urlBytes, generateJwtKeyPair, signJwt } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const INPUT =
  "w-full h-11 rounded-xl bg-surface-container-low px-3 text-body-md text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none";
const AREA =
  "w-full rounded-xl bg-surface-container-low p-3 font-mono text-[13px] text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none resize-y";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors disabled:opacity-40";
const LABEL = "block text-label-md font-medium text-on-surface mb-1.5";

const GROUPS: [string, string[]][] = [
  ["Shared secret (HMAC)", ["HS256", "HS384", "HS512"]],
  ["RSA", ["RS256", "RS384", "RS512"]],
  ["RSA-PSS", ["PS256", "PS384", "PS512"]],
  ["Elliptic curve", ["ES256", "ES384", "ES512"]],
  ["Ed25519", ["EdDSA"]],
];

const now = () => Math.floor(Date.now() / 1000);
const samplePayload = () => JSON.stringify({ sub: "user_8421", name: "Ada Lovelace", role: "admin", iat: now(), exp: now() + 3600 }, null, 2);
const randomSecret = () => b64urlBytes(crypto.getRandomValues(new Uint8Array(32)));

/** Sign JWTs in the browser with a secret or a private key; generate test keys. */
export default function JwtGenerator() {
  const [alg, setAlg] = useState("HS256");
  const [payload, setPayload] = useState(samplePayload);
  const [header, setHeader] = useState("");
  const [secret, setSecret] = useState("change-me-to-a-long-random-secret");
  const [privateKey, setPrivateKey] = useState("");
  const [publicKey, setPublicKey] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const run = useRef(0);
  const hmac = JWT_ALGS[alg].kind === "hmac";

  useEffect(() => {
    const id = ++run.current;
    (async () => {
      try {
        let body: unknown;
        try {
          body = JSON.parse(payload);
        } catch {
          throw new Error("The payload isn't valid JSON.");
        }
        let extra: Record<string, unknown> = {};
        if (header.trim()) {
          try {
            extra = JSON.parse(header);
          } catch {
            throw new Error("The extra header isn't valid JSON.");
          }
        }
        if (!hmac && !privateKey.trim()) throw new Error("Paste a private key, or generate a key pair to try it out.");
        const t = await signJwt(alg, body, hmac ? secret : privateKey, extra);
        if (id === run.current) {
          setToken(t);
          setError(null);
        }
      } catch (e) {
        if (id === run.current) {
          setToken("");
          setError((e as Error).message);
        }
      }
    })();
  }, [alg, payload, header, secret, privateKey, hmac]);

  const setTime = (field: "iat" | "exp", seconds: number) => {
    try {
      const o = JSON.parse(payload);
      o[field] = now() + seconds;
      if (field === "exp" && o.iat === undefined) o.iat = now();
      setPayload(JSON.stringify(o, null, 2));
    } catch {
      setError("Fix the payload JSON first.");
    }
  };

  const makeKeys = async () => {
    setGenerating(true);
    try {
      const k = await generateJwtKeyPair(alg);
      setPrivateKey(k.privatePem);
      setPublicKey(k.publicPem);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGenerating(false);
    }
  };

  const [h, p, s] = token.split(".");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] gap-4 items-start">
      <section className={`${CARD} p-5 space-y-4`} aria-label="Token settings">
        <label className="block">
          <span className={LABEL}>Algorithm</span>
          <select
            value={alg}
            onChange={(e) => {
              setAlg(e.target.value);
              setPublicKey("");
              if (JWT_ALGS[e.target.value].kind !== JWT_ALGS[alg].kind || JWT_ALGS[e.target.value].kind === "ec") setPrivateKey("");
            }}
            className={INPUT}
          >
            {GROUPS.map(([g, algs]) => (
              <optgroup key={g} label={g}>
                {algs.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label htmlFor="jwt-payload" className="text-label-md font-medium text-on-surface">
              Payload (claims)
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setTime("iat", 0)} className={BTN}>
                iat = now
              </button>
              <button type="button" onClick={() => setTime("exp", 3600)} className={BTN}>
                exp in 1 hour
              </button>
              <button type="button" onClick={() => setTime("exp", 86400)} className={BTN}>
                exp in 1 day
              </button>
            </div>
          </div>
          <textarea id="jwt-payload" value={payload} onChange={(e) => setPayload(e.target.value)} rows={8} spellCheck={false} className={AREA} />
        </div>

        <label className="block">
          <span className={LABEL}>Extra header fields (optional)</span>
          <input value={header} onChange={(e) => setHeader(e.target.value)} placeholder='{"kid": "key-2026-01"}' spellCheck={false} className={`${INPUT} font-mono`} />
        </label>

        {hmac ? (
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="jwt-secret" className="text-label-md font-medium text-on-surface">
                Secret
              </label>
              <button type="button" onClick={() => setSecret(randomSecret())} className={BTN}>
                Random secret
              </button>
            </div>
            <input id="jwt-secret" value={secret} onChange={(e) => setSecret(e.target.value)} spellCheck={false} className={`${INPUT} font-mono`} />
            {new TextEncoder().encode(secret).length < 32 && secret && (
              <p className="mt-1.5 text-body-sm text-on-surface-variant">Use at least 32 characters of random text for {alg}; short secrets can be guessed.</p>
            )}
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="jwt-key" className="text-label-md font-medium text-on-surface">
                Private key (PKCS#8 PEM)
              </label>
              <button type="button" onClick={makeKeys} disabled={generating} className={BTN}>
                {generating ? "Generating…" : "Generate a key pair"}
              </button>
            </div>
            <textarea id="jwt-key" value={privateKey} onChange={(e) => setPrivateKey(e.target.value)} rows={5} spellCheck={false} placeholder="-----BEGIN PRIVATE KEY-----" className={AREA} />
          </div>
        )}
      </section>

      <section className={`${CARD} p-5 min-w-0`} aria-label="Signed token" aria-live="polite">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-on-surface">Signed token</span>
          {token && <CopyButton value={token} className={BTN} iconSize={16} label="Copy token" />}
        </div>
        {error ? (
          <p role="alert" className="mt-3 rounded-xl bg-error-container text-on-error-container px-3 py-2 text-body-sm">
            {error}
          </p>
        ) : (
          <p className="mt-3 rounded-xl bg-surface-container-low p-4 font-mono text-[13px] leading-relaxed break-all">
            <span className="text-error">{h}</span>.<span className="text-primary">{p}</span>.<span className="text-tertiary">{s}</span>
          </p>
        )}
        <p className="mt-3 text-body-sm text-on-surface-variant">
          Header, payload and signature are shown in different colours. Check the token in the{" "}
          <Link href="/tools/jwt-debugger" className="underline underline-offset-2">
            JWT Debugger
          </Link>
          .
        </p>
        {publicKey && !hmac && (
          <div className="mt-5">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-label-md font-medium text-on-surface">Public key, for verifying</span>
              <CopyButton value={publicKey} className={BTN} iconSize={16} label="Copy" />
            </div>
            <pre tabIndex={0} className="overflow-x-auto rounded-xl bg-surface-container-low p-3 font-mono text-[12px] text-on-surface whitespace-pre">
              {publicKey}
            </pre>
            <p className="mt-2 text-body-sm text-on-surface-variant">This key pair was made in your browser for testing. It isn&apos;t saved anywhere.</p>
          </div>
        )}
      </section>
    </div>
  );
}
