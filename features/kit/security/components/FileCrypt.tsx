"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import Icon from "@/components/common/Icon";
import { decryptFileBytes, encryptFileBytes, passwordStrength } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const INPUT =
  "w-full h-11 rounded-xl bg-surface-container-low px-3 text-body-md text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none";
const LABEL = "block text-label-md font-medium text-on-surface mb-1.5";
const size = (n: number) => (n < 1024 ? `${n} bytes` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const LARGE = 500 * 1048576;

function save(data: Uint8Array, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data.slice().buffer as ArrayBuffer], { type: "application/octet-stream" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Encrypt or decrypt one file with a password, entirely in the browser. */
function FileCrypt({ mode }: { mode: "encrypt" | "decrypt" }) {
  const [file, setFile] = useState<File | null>(null);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [over, setOver] = useState(false);
  const enc = mode === "encrypt";
  const strength = passwordStrength(pw);
  const mismatch = enc && pw2.length > 0 && pw !== pw2;
  const ready = file && pw && (!enc || pw === pw2);

  async function run(e: FormEvent) {
    e.preventDefault();
    if (!file || !ready) return;
    setBusy(true);
    setMsg(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (enc) {
        const out = await encryptFileBytes(bytes, file.name, pw);
        save(out, `${file.name}.enc`);
        setMsg({ ok: true, text: `Saved ${file.name}.enc (${size(out.length)}). Keep the password safe: without it the file can't be opened.` });
      } else {
        const r = await decryptFileBytes(bytes, pw);
        save(r.data, r.name || file.name.replace(/\.enc$/i, ""));
        setMsg({ ok: true, text: `Decrypted and saved ${r.name} (${size(r.data.length)}).` });
      }
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={run} className={`${CARD} p-5 max-w-2xl`} aria-label={enc ? "Encrypt a file" : "Decrypt a file"}>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
        }}
        className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center cursor-pointer transition-colors ${over ? "border-on-surface bg-surface-container-low" : "border-line hover:bg-surface-container-low"}`}
      >
        <Icon name={enc ? "lock" : "lock_open"} size={28} className="text-on-surface-variant" />
        <span className="text-body-md text-on-surface">{file ? file.name : enc ? "Choose a file to encrypt, or drop it here" : "Choose the .enc file, or drop it here"}</span>
        <span className="text-body-sm text-on-surface-variant">{file ? size(file.size) : "It stays on your device"}</span>
        <input type="file" accept={enc ? undefined : ".enc"} className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>
      {file && file.size > LARGE && <p className="mt-2 text-body-sm text-on-surface-variant">This is a large file; it may take a while and needs free memory on your device.</p>}

      <div className="mt-5 space-y-4">
        <label className="block">
          <span className={LABEL}>Password</span>
          <div className="relative">
            <input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={enc ? "new-password" : "current-password"} className={`${INPUT} pr-12`} />
            <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-1 top-1 h-9 w-9 inline-flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container">
              <Icon name={show ? "visibility_off" : "visibility"} size={18} />
            </button>
          </div>
          {enc && pw && (
            <span className={`mt-1.5 block text-body-sm ${strength.label === "Too short" || strength.label === "Weak" ? "text-error" : "text-on-surface-variant"}`}>
              {strength.label}
              {strength.label === "Too short" || strength.label === "Weak" ? ". Use a longer passphrase: four or more random words work well." : ""}
            </span>
          )}
        </label>
        {enc && (
          <label className="block">
            <span className={LABEL}>Type it again</span>
            <input type={show ? "text" : "password"} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" aria-invalid={mismatch} className={INPUT} />
            {mismatch && <span className="mt-1.5 block text-body-sm text-error">The passwords don't match.</span>}
          </label>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={!ready || busy} className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-on-surface text-surface font-medium disabled:opacity-40">
          <Icon name={enc ? "lock" : "lock_open"} size={18} />
          {busy ? (enc ? "Encrypting…" : "Decrypting…") : enc ? "Encrypt and download" : "Decrypt and download"}
        </button>
        <Link href={enc ? "/tools/decrypt-file" : "/tools/encrypt-file"} className="text-body-sm text-on-surface underline underline-offset-2 min-h-[32px] inline-flex items-center">
          {enc ? "Need to open an encrypted file?" : "Need to encrypt a file?"}
        </Link>
      </div>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`mt-4 rounded-xl px-3 py-2 text-body-sm ${msg.ok ? "bg-surface-container text-on-surface" : "bg-error-container text-on-error-container"}`}>
          {msg.text}
        </p>
      )}
    </form>
  );
}

export const EncryptFile = () => <FileCrypt mode="encrypt" />;
export const DecryptFile = () => <FileCrypt mode="decrypt" />;
export default EncryptFile;
