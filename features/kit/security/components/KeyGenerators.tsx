"use client";

import { useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import DownloadButton from "@/components/tools/DownloadButton";
import { KEY_ALGS, generateKeyMaterial, pem, pkcs8ToPkcs1, spkiToPkcs1, sshFingerprint, sshPrivateKey, sshPublicLine, type KeyAlg } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const INPUT =
  "w-full h-11 rounded-xl bg-surface-container-low px-3 text-body-md text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors";
const LABEL = "block text-label-md font-medium text-on-surface mb-1.5";

type Mode = "pair" | "rsa" | "ssh";
interface Output {
  label: string;
  text: string;
  filename: string;
  secret?: boolean;
}

function Block({ o }: { o: Output }) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <span className="text-label-md font-medium text-on-surface inline-flex items-center gap-1.5">
          {o.secret && <Icon name="lock" size={15} className="text-error" />}
          {o.label}
        </span>
        <div className="flex gap-1.5">
          <CopyButton value={o.text} className={BTN} iconSize={16} label="Copy" />
          <DownloadButton value={o.text} filename={o.filename} mime="text/plain" className={BTN} iconSize={16} label="Save" />
        </div>
      </div>
      <pre tabIndex={0} aria-label={o.label} className="max-h-[260px] overflow-auto rounded-xl bg-surface-container-low p-3 font-mono text-[12px] leading-relaxed text-on-surface whitespace-pre-wrap break-all">
        {o.text}
      </pre>
    </div>
  );
}

/** Shared key generator: the mode decides which algorithms and formats are offered. */
function KeyGenerator({ mode }: { mode: Mode }) {
  const algs = mode === "rsa" ? KEY_ALGS.filter((a) => a.value.startsWith("rsa")) : mode === "ssh" ? KEY_ALGS.filter((a) => a.value === "ed25519" || a.value === "rsa-4096" || a.value === "ecdsa-p256") : KEY_ALGS;
  const [alg, setAlg] = useState<KeyAlg>(algs[0].value);
  const [comment, setComment] = useState("you@laptop");
  const [busy, setBusy] = useState(false);
  const [outputs, setOutputs] = useState<Output[] | null>(null);
  const [info, setInfo] = useState<{ fingerprint: string; ms: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setBusy(true);
    setError(null);
    const t0 = performance.now();
    try {
      const k = await generateKeyMaterial(alg);
      const fingerprint = await sshFingerprint(k);
      const name = alg === "ed25519" ? "id_ed25519" : alg.startsWith("ecdsa") ? "id_ecdsa" : "id_rsa";
      const out: Output[] = [];
      if (mode === "ssh") {
        out.push({ label: `Public key (${name}.pub): paste into GitHub or authorized_keys`, text: sshPublicLine(k, comment.trim()) + "\n", filename: `${name}.pub` });
        out.push({ label: `Private key (${name}): keep secret`, text: sshPrivateKey(k, comment.trim()), filename: name, secret: true });
      } else {
        out.push({ label: "Private key (PKCS#8 PEM)", text: pem(k.pkcs8, "PRIVATE KEY"), filename: "private-key.pem", secret: true });
        out.push({ label: "Public key (SPKI PEM)", text: pem(k.spki, "PUBLIC KEY"), filename: "public-key.pem" });
        if (alg.startsWith("rsa")) {
          out.push({ label: "Private key (PKCS#1, “BEGIN RSA PRIVATE KEY”)", text: pem(pkcs8ToPkcs1(k.pkcs8), "RSA PRIVATE KEY"), filename: "private-key-pkcs1.pem", secret: true });
          if (mode === "rsa") out.push({ label: "Public key (PKCS#1)", text: pem(spkiToPkcs1(k.spki), "RSA PUBLIC KEY"), filename: "public-key-pkcs1.pem" });
        }
        out.push({ label: "Public key (JWK)", text: JSON.stringify(k.jwkPublic, null, 2) + "\n", filename: "public.jwk.json" });
        out.push({ label: "Private key (JWK)", text: JSON.stringify(k.jwkPrivate, null, 2) + "\n", filename: "private.jwk.json", secret: true });
        out.push({ label: "OpenSSH public key", text: sshPublicLine(k, comment.trim()) + "\n", filename: "key.pub" });
      }
      setOutputs(out);
      setInfo({ fingerprint, ms: Math.round(performance.now() - t0) });
    } catch (e) {
      setError((e as Error).message.includes("Ed25519") || (e as Error).name === "NotSupportedError" ? "This browser can't make Ed25519 keys yet. Update it, or choose ECDSA or RSA." : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] gap-4 items-start">
      <section className={`${CARD} p-5 space-y-4`} aria-label="Settings">
        <label className="block">
          <span className={LABEL}>{mode === "rsa" ? "Key size" : "Key type"}</span>
          <select value={alg} onChange={(e) => setAlg(e.target.value as KeyAlg)} className={INPUT}>
            {algs.map((a) => (
              <option key={a.value} value={a.value}>
                {mode === "rsa" ? a.label.replace("RSA ", "") + " bits" : a.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={LABEL}>Comment</span>
          <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="you@laptop" className={INPUT} />
          <span className="mt-1 block text-body-sm text-tx-faint">Added to the public key so you can tell keys apart</span>
        </label>
        <button type="button" onClick={generate} disabled={busy} className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-on-surface text-surface font-medium disabled:opacity-40">
          <Icon name="key" size={18} /> {busy ? (alg.startsWith("rsa") ? "Finding large primes…" : "Generating…") : outputs ? "Generate a new pair" : "Generate key pair"}
        </button>
        <p className="text-body-sm text-on-surface-variant">Keys are made by your browser and exist only on this page. Save the private key before you leave.</p>
      </section>

      <section className={`${CARD} p-5 min-w-0 space-y-5`} aria-label="Keys" aria-live="polite">
        {error && (
          <p role="alert" className="rounded-xl bg-error-container text-on-error-container px-3 py-2 text-body-md">
            {error}
          </p>
        )}
        {!outputs && !error && <p className="text-body-md text-tx-faint">Choose a key type and press Generate.</p>}
        {info && (
          <p className="text-body-sm text-on-surface-variant">
            Fingerprint <span className="font-mono text-on-surface break-all">{info.fingerprint}</span> · made in {info.ms} ms
          </p>
        )}
        {outputs?.map((o) => <Block key={o.label} o={o} />)}
        {mode === "ssh" && outputs && (
          <div className="rounded-xl bg-surface-container-low p-4 text-body-sm text-on-surface">
            <p className="font-medium">Install it</p>
            <ol className="mt-2 list-decimal pl-5 space-y-1 text-on-surface-variant">
              <li>
                Save both files into <code className="font-mono text-on-surface">~/.ssh/</code>.
              </li>
              <li>
                Protect the private key: <code className="font-mono text-on-surface">chmod 600 ~/.ssh/{alg === "ed25519" ? "id_ed25519" : alg.startsWith("ecdsa") ? "id_ecdsa" : "id_rsa"}</code>
              </li>
              <li>
                Optional passphrase: <code className="font-mono text-on-surface">ssh-keygen -p -f ~/.ssh/{alg === "ed25519" ? "id_ed25519" : alg.startsWith("ecdsa") ? "id_ecdsa" : "id_rsa"}</code>
              </li>
              <li>Paste the public key into GitHub (Settings → SSH and GPG keys) or a server's ~/.ssh/authorized_keys.</li>
            </ol>
          </div>
        )}
      </section>
    </div>
  );
}

export const KeyPairGenerator = () => <KeyGenerator mode="pair" />;
export const RsaKeyGenerator = () => <KeyGenerator mode="rsa" />;
export const SshKeyGenerator = () => <KeyGenerator mode="ssh" />;
export default KeyPairGenerator;
