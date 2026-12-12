"use client";

import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import { base32ToBytes, buildOtpauth, bytesToBase32, parseOtpauth, totp, type OtpAlgorithm } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const INPUT =
  "w-full h-11 rounded-xl bg-surface-container-low px-3 text-body-md text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors";
const LABEL = "block text-label-md font-medium text-on-surface mb-1.5";

/** Live TOTP codes from a secret or otpauth link, and a setup QR code for testing 2FA. */
export default function TotpGenerator() {
  const [input, setInput] = useState("JBSWY3DPEHPK3PXP");
  const [issuer, setIssuer] = useState("Example App");
  const [account, setAccount] = useState("you@example.com");
  const [algorithm, setAlgorithm] = useState<OtpAlgorithm>("SHA-1");
  const [digits, setDigits] = useState(6);
  const [period, setPeriod] = useState(30);
  const [now, setNow] = useState(() => Date.now());
  const [codes, setCodes] = useState<{ code: string; next: string; remaining: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);

  /* An otpauth:// link fills in every setting from the link itself. */
  const fromLink = useMemo(() => {
    if (!/^otpauth:/i.test(input.trim())) return null;
    try {
      return parseOtpauth(input);
    } catch (e) {
      return e as Error;
    }
  }, [input]);
  const cfg = fromLink && !(fromLink instanceof Error) ? fromLink : { secret: input, issuer, account, algorithm, digits, period };

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (fromLink instanceof Error) throw fromLink;
        const key = base32ToBytes(cfg.secret);
        if (key.length < 10) throw new Error("That secret is very short. Real secrets are usually 16 or 32 characters.");
        const cur = await totp(key, now, cfg);
        const nxt = await totp(key, now + cfg.period * 1000, cfg);
        if (alive) {
          setCodes({ code: cur.code, next: nxt.code, remaining: cur.remaining });
          setError(null);
        }
      } catch (e) {
        if (alive) {
          setCodes(null);
          setError((e as Error).message);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [cfg.secret, cfg.algorithm, cfg.digits, cfg.period, now, fromLink]);

  const uri = !error ? buildOtpauth({ ...cfg, secret: cfg.secret }) : "";
  useEffect(() => {
    let alive = true;
    if (!uri) return setQr(null);
    import("qrcode").then((q) => q.toDataURL(uri, { margin: 1, width: 220, errorCorrectionLevel: "M" })).then((d) => alive && setQr(d));
    return () => {
      alive = false;
    };
  }, [uri]);

  const pretty = (c: string) => (c.length === 6 ? `${c.slice(0, 3)} ${c.slice(3)}` : c.length === 8 ? `${c.slice(0, 4)} ${c.slice(4)}` : c);
  const pct = codes ? (codes.remaining / cfg.period) * 100 : 0;
  const linked = fromLink && !(fromLink instanceof Error);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4 items-start">
      <section className={`${CARD} p-5 space-y-4`} aria-label="Secret">
        <label className="block">
          <span className={LABEL}>Secret key or otpauth:// link</span>
          <input value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} autoComplete="off" className={`${INPUT} font-mono`} />
        </label>
        <button type="button" onClick={() => setInput(bytesToBase32(crypto.getRandomValues(new Uint8Array(20))))} className={BTN}>
          <Icon name="casino" size={16} /> New random secret
        </button>
        {linked ? (
          <p className="text-body-sm text-on-surface-variant">Settings come from the link: {cfg.issuer || "no issuer"}, {cfg.account}, {cfg.algorithm}, {cfg.digits} digits every {cfg.period} s.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className={LABEL}>Issuer</span>
                <input value={issuer} onChange={(e) => setIssuer(e.target.value)} className={INPUT} />
              </label>
              <label className="block">
                <span className={LABEL}>Account</span>
                <input value={account} onChange={(e) => setAccount(e.target.value)} className={INPUT} />
              </label>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <label className="block">
                <span className={LABEL}>Algorithm</span>
                <select value={algorithm} onChange={(e) => setAlgorithm(e.target.value as OtpAlgorithm)} className={INPUT}>
                  <option>SHA-1</option>
                  <option>SHA-256</option>
                  <option>SHA-512</option>
                </select>
              </label>
              <label className="block">
                <span className={LABEL}>Digits</span>
                <select value={digits} onChange={(e) => setDigits(Number(e.target.value))} className={INPUT}>
                  <option value={6}>6</option>
                  <option value={7}>7</option>
                  <option value={8}>8</option>
                </select>
              </label>
              <label className="block">
                <span className={LABEL}>Every</span>
                <select value={period} onChange={(e) => setPeriod(Number(e.target.value))} className={INPUT}>
                  <option value={30}>30 s</option>
                  <option value={60}>60 s</option>
                </select>
              </label>
            </div>
          </>
        )}
      </section>

      <section className={`${CARD} p-5 min-w-0`} aria-label="Code">
        {error ? (
          <p role="alert" className="rounded-xl bg-error-container text-on-error-container px-3 py-2 text-body-md">
            {error}
          </p>
        ) : (
          codes && (
            <div className="flex flex-col sm:flex-row gap-6 sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="text-label-md text-on-surface-variant">Current code</p>
                <p className="mt-1 font-mono text-[clamp(40px,7vw,64px)] leading-none tracking-wider text-on-surface tabular-nums" aria-live="polite">
                  {pretty(codes.code)}
                </p>
                <div className="mt-4 flex items-center gap-3">
                  <div className="h-1.5 flex-1 rounded-full bg-surface-container-high overflow-hidden" role="progressbar" aria-label="Time left" aria-valuemin={0} aria-valuemax={cfg.period} aria-valuenow={codes.remaining}>
                    <div className={`h-full rounded-full transition-[width] duration-500 ${codes.remaining <= 5 ? "bg-error" : "bg-primary"}`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-body-sm text-on-surface-variant tabular-nums w-10 text-right">{codes.remaining}s</span>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <CopyButton value={codes.code} className={BTN} iconSize={16} label="Copy code" />
                  <span className="text-body-sm text-on-surface-variant">
                    Next: <span className="font-mono">{pretty(codes.next)}</span>
                  </span>
                </div>
              </div>
              {qr && (
                <figure className="shrink-0 text-center">
                  <img src={qr} alt="Setup QR code for an authenticator app" width={180} height={180} className="rounded-lg bg-white p-1" />
                  <figcaption className="mt-1 text-label-sm text-on-surface-variant">Scan to add to an app</figcaption>
                </figure>
              )}
            </div>
          )
        )}
        {uri && (
          <div className="mt-5">
            <p className="text-label-md font-medium text-on-surface mb-1.5">Setup link</p>
            <div className="flex items-start gap-2">
              <code className="flex-1 min-w-0 rounded-xl bg-surface-container-low px-3 py-2 font-mono text-[12px] text-on-surface break-all">{uri}</code>
              <CopyButton value={uri} className="icon-btn !w-9 !h-9 shrink-0" iconSize={15} iconOnly title="Copy link" />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
