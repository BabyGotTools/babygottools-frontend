/** Workspace specs for the kit Security tools, keyed by slug. Loaded only on Security tool pages. */
import type { FormResult, TextResult, TextToolSpec, ToolSpec } from "../types";
import { generatePins, randomStrings, redactText, REDACT_LABELS, type RedactKind, makePassphrase, crackTime, PASSPHRASE_WORDS } from "./engines";

/** Shared: a plain "please enter…" result for missing or invalid input. */
const need = (what: string): FormResult => ({ note: `Enter ${what} to see the result.` });

/** Shared: turn a thrown engine error into a readable error result for text tools. */
const fail = (e: unknown): TextResult => ({ output: "", error: true, note: e instanceof Error ? e.message : String(e) });

export const SPECS: Record<string, ToolSpec> = {
  "totp-generator": { kind: "component", component: "TotpGenerator" },
  "encrypt-file": { kind: "component", component: "EncryptFile" },
  "decrypt-file": { kind: "component", component: "DecryptFile" },
  "pin-generator": {
    kind: "form",
    random: true,
    fields: [
      { id: "length", label: "Digits", type: "number", default: 6, min: 4, max: 12 },
      { id: "count", label: "How many", type: "number", default: 5, min: 1, max: 100 },
      { id: "avoid", label: "Skip easy-to-guess PINs (1234, 0000, years…)", type: "toggle", default: true },
    ],
    compute: (v) => {
      const pins = generatePins(Number(v.length), Number(v.count), Boolean(v.avoid));
      const bits = Math.round(pins[0].length * Math.log2(10));
      return {
        results: pins.map((p, i) => ({ label: pins.length > 1 ? `PIN ${i + 1}` : "PIN", value: p, primary: i === 0 })),
        note: `Each ${pins[0].length}-digit PIN has 1 in ${(10 ** pins[0].length).toLocaleString("en-US")} odds of being guessed in one try (about ${bits} bits). Phones lock after a few wrong tries, which is what keeps short PINs safe.`,
      };
    },
  },
  "random-string": {
    kind: "form",
    random: true,
    fields: [
      { id: "length", label: "Length", type: "number", default: 24, min: 1, max: 1024 },
      { id: "count", label: "How many", type: "number", default: 5, min: 1, max: 500 },
      { id: "lower", label: "Lowercase a–z", type: "toggle", default: true },
      { id: "upper", label: "Uppercase A–Z", type: "toggle", default: true },
      { id: "digits", label: "Digits 0–9", type: "toggle", default: true },
      { id: "symbols", label: "Symbols !@#…", type: "toggle", default: false },
      { id: "noLookalikes", label: "Leave out look-alikes (I l 1 O 0 o)", type: "toggle", default: false },
      { id: "custom", label: "Extra characters", type: "text", default: "", placeholder: "Optional, e.g. _-" },
    ],
    compute: (v) => {
      const r = randomStrings({
        length: Number(v.length),
        count: Number(v.count),
        lower: Boolean(v.lower),
        upper: Boolean(v.upper),
        digits: Boolean(v.digits),
        symbols: Boolean(v.symbols),
        noLookalikes: Boolean(v.noLookalikes),
        custom: String(v.custom ?? ""),
      });
      return {
        code: { label: `${r.strings.length} string${r.strings.length === 1 ? "" : "s"}`, text: r.strings.join("\n") },
        results: [{ label: "Strength of each", value: `${r.bits} bits`, hint: `${r.poolSize} possible characters per position` }],
        download: { filename: "random-strings.txt", content: r.strings.join("\n") + "\n", mime: "text/plain" },
      };
    },
  },
  "text-redactor": {
    kind: "text",
    sample:
      "Hi team, the customer is Maria Silva (maria.silva@example.com, +44 20 7946 0958).\nShe paid with card 4111 1111 1111 1111 from IP 203.0.113.42 and asked us to refund to DE89 3704 0044 0532 0130 00.\nTicket: https://support.example.com/tickets/88213",
    inputLabel: "Text to redact",
    outputLabel: "Redacted",
    options: [
      { id: "email", label: "Emails", type: "toggle", default: true },
      { id: "phone", label: "Phone numbers", type: "toggle", default: true },
      { id: "card", label: "Card numbers", type: "toggle", default: true },
      { id: "iban", label: "IBANs", type: "toggle", default: true },
      { id: "ip", label: "IP addresses", type: "toggle", default: true },
      { id: "url", label: "Links", type: "toggle", default: false },
      { id: "ssn", label: "US SSNs", type: "toggle", default: true },
      { id: "words", label: "Also hide (names, comma-separated)", type: "text", default: "Maria Silva", placeholder: "Names or words" },
      { id: "style", label: "Replace with", type: "select", options: [{ value: "block", label: "Black bars ████" }, { value: "label", label: "Labels [EMAIL]" }, { value: "stars", label: "Stars ****" }], default: "block" },
    ],
    run: (input, o) => {
      const kinds = (["email", "phone", "card", "iban", "ip", "url", "ssn"] as RedactKind[]).filter((k) => o[k]);
      const words = String(o.words ?? "").split(",");
      if (words.some((w) => w.trim())) kinds.push("custom");
      const r = redactText(input, { kinds, words, style: String(o.style) as "block" });
      const found = (Object.keys(r.counts) as RedactKind[]).map((k) => `${REDACT_LABELS[k]}: ${r.counts[k]}`);
      return { output: r.output, stats: [{ label: "Hidden", value: Object.values(r.counts).reduce((a, b) => a + (b ?? 0), 0) }], note: found.length ? found.join(" · ") : "Nothing to hide was found." };
    },
  },
  "passphrase-generator": {
    kind: "form",
    random: true,
    fields: [
      { id: "words", label: "Words", type: "number", default: 5, min: 3, max: 12 },
      { id: "count", label: "How many", type: "number", default: 4, min: 1, max: 20 },
      { id: "sep", label: "Between words", type: "select", options: [{ value: "-", label: "Hyphen -" }, { value: " ", label: "Space" }, { value: ".", label: "Dot ." }, { value: "_", label: "Underscore _" }, { value: "", label: "Nothing" }], default: "-" },
      { id: "capitalize", label: "Capitalise each word", type: "toggle", default: false },
      { id: "number", label: "Add one digit", type: "toggle", default: true },
    ],
    compute: (v) => {
      const list = Array.from({ length: Math.min(20, Math.max(1, Number(v.count) || 1)) }, () => makePassphrase({ words: Number(v.words), sep: String(v.sep ?? "-"), capitalize: Boolean(v.capitalize), number: Boolean(v.number) }));
      const bits = list[0].bits;
      return {
        results: list.map((p, i) => ({ label: list.length > 1 ? `Passphrase ${i + 1}` : "Passphrase", value: p.phrase, primary: i === 0 })),
        note: `Each is about ${bits} bits of randomness (${PASSPHRASE_WORDS.length.toLocaleString("en-US")}-word list). Guessing it at 10 billion tries a second would take ${crackTime(bits)}.${bits < 50 ? " Add a word for accounts that matter." : ""}`,
      };
    },
  },
  "key-pair-generator": { kind: "component", component: "KeyPairGenerator" },
  "rsa-key-generator": { kind: "component", component: "RsaKeyGenerator" },
  "ssh-key-generator": { kind: "component", component: "SshKeyGenerator" },
  "exif-viewer": { kind: "component", component: "ExifViewer" },
};
