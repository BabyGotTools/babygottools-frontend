import { describe, expect, it } from "vitest";
import { randomBelow, base32ToBytes, bytesToBase32, hotp, totp, parseOtpauth, buildOtpauth, encryptFileBytes, decryptFileBytes, passwordStrength, isWeakPin, generatePins, randomStrings, redactText, PASSPHRASE_WORDS, makePassphrase, crackTime, generateKeyMaterial, sshPublicLine, sshPublicBlob, sshFingerprint, sshPrivateKey, pkcs8ToPkcs1, spkiToPkcs1, pem, concatBytes, toDms, formatExposure, formatExifValue } from "@/features/kit/security/engines";
import { SPECS } from "@/features/kit/security/specs";
import { COMPONENTS } from "@/features/kit/security/components";
import { kitSecurityDefs } from "@/data/kit/security";
import { devTools } from "@/data/devTools";
import { textTools } from "@/data/textTools";
import { imageTools } from "@/data/imageTools";
import { utilityTools } from "@/data/utilityTools";
import { PDF_TOOLS } from "@/data/pdfTools";
import { asResult, defaultOptions, defaultValues, type FormToolSpec, type TextToolSpec } from "@/features/kit/types";

/** Run a text spec on an input with its default options plus overrides. */
export async function runText(slug: string, input: string, over: Record<string, string | number | boolean> = {}, second = "") {
  const spec = SPECS[slug] as TextToolSpec;
  return asResult(await spec.run(input, { ...defaultOptions(spec.options ?? []), ...over }, second));
}

/** Run a form spec with its defaults plus overrides. */
export async function runForm(slug: string, over: Record<string, string | number | boolean> = {}) {
  const spec = SPECS[slug] as FormToolSpec;
  return spec.compute({ ...defaultValues(spec.fields), __seed: 0, __tick: 0, ...over });
}

describe("kit security registry", () => {
  it("every kit developer tool has a spec, and every spec a tool", () => {
    expect(new Set(kitSecurityDefs.map((d) => d.slug))).toEqual(new Set(Object.keys(SPECS)));
  });

  it("kit tools reach the developer registry (Security filter) with a kit marker", () => {
    for (const d of kitSecurityDefs) expect(devTools.find((t) => t.slug === d.slug)?.kit, d.slug).toBe("security");
  });

  it("slugs are unique across every registry", () => {
    const all = [...devTools, ...textTools, ...imageTools, ...utilityTools, ...PDF_TOOLS].map((t) => t.slug);
    expect(all.length).toBe(new Set(all).size);
  });

  it("every text spec runs its sample without an error", async () => {
    for (const [slug, spec] of Object.entries(SPECS)) {
      if (spec.kind === "form" || spec.kind === "component") continue;
      const r = await runText(slug, spec.sample ?? "", {}, (spec as TextToolSpec).second?.sample ?? "");
      expect(r.error, `${slug}: ${r.note}`).toBeFalsy();
    }
  });

  it("every form computes its defaults without an error", async () => {
    for (const [slug, spec] of Object.entries(SPECS)) {
      if (spec.kind !== "form") continue;
      const r = await runForm(slug);
      expect(r.error, `${slug}: ${r.note}`).toBeFalsy();
    }
  });

  it("every component spec names an existing component", () => {
    for (const spec of Object.values(SPECS)) if (spec.kind === "component") expect(COMPONENTS[spec.component]).toBeTypeOf("function");
  });
});

describe("totp", () => {
  const ascii = (s: string) => new TextEncoder().encode(s);
  it("matches the RFC 6238 test vectors", async () => {
    const s1 = ascii("12345678901234567890");
    const s256 = ascii("12345678901234567890123456789012");
    const s512 = ascii("1234567890123456789012345678901234567890123456789012345678901234");
    const at = async (s: Uint8Array, t: number, a: "SHA-1" | "SHA-256" | "SHA-512") => (await totp(s, t * 1000, { digits: 8, algorithm: a })).code;
    expect([await at(s1, 59, "SHA-1"), await at(s1, 1111111109, "SHA-1"), await at(s1, 1111111111, "SHA-1"), await at(s1, 1234567890, "SHA-1"), await at(s1, 2000000000, "SHA-1")]).toEqual(["94287082", "07081804", "14050471", "89005924", "69279037"]);
    expect(await at(s256, 59, "SHA-256")).toBe("46119246");
    expect(await at(s512, 59, "SHA-512")).toBe("90693936");
    expect((await totp(s1, 59_000)).remaining).toBe(1);
    expect(await hotp(s1, 0)).toBe("755224");
  });
  it("reads and writes secrets and otpauth links", () => {
    expect(bytesToBase32(base32ToBytes("jbsw y3dp ehpk 3pxp"))).toBe("JBSWY3DPEHPK3PXP");
    expect(() => base32ToBytes("abc1")).toThrow(/“1”/);
    const o = parseOtpauth("otpauth://totp/Example:alice%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=Example&digits=8&algorithm=SHA256");
    expect(o).toEqual({ secret: "JBSWY3DPEHPK3PXP", issuer: "Example", account: "alice@example.com", algorithm: "SHA-256", digits: 8, period: 30 });
    expect(parseOtpauth(buildOtpauth(o))).toEqual(o);
    expect(() => parseOtpauth("otpauth://hotp/x?secret=A")).toThrow(/HOTP/);
  });
  it("draws unbiased random numbers", () => {
    let i = 0;
    const seq = [4294967295, 7];
    expect(randomBelow(10, (b) => ((b[0] = seq[i++]), b))).toBe(7);
  });
});

describe("file encryption", () => {
  it("round-trips data and the file name", async () => {
    const data = new TextEncoder().encode("secret report ✓");
    const enc = await encryptFileBytes(data, "report.pdf", "correct horse", 2000);
    expect(new TextDecoder().decode(enc.slice(0, 5))).toBe("BGTF1");
    const dec = await decryptFileBytes(enc, "correct horse");
    expect(dec.name).toBe("report.pdf");
    expect(new TextDecoder().decode(dec.data)).toBe("secret report ✓");
    await expect(decryptFileBytes(enc, "wrong")).rejects.toThrow(/Wrong password/);
    const tampered = enc.slice();
    tampered[tampered.length - 1] ^= 1;
    await expect(decryptFileBytes(tampered, "correct horse")).rejects.toThrow(/changed/);
    await expect(decryptFileBytes(new Uint8Array(80), "x")).rejects.toThrow(/wasn't encrypted/);
  });
  it("rates passwords", () => {
    expect(passwordStrength("abc").label).toBe("Too short");
    expect(passwordStrength("password").label).toBe("Weak");
    expect(passwordStrength("correct horse battery staple").label).toBe("Very strong");
  });
});

describe("pins and random strings", () => {
  it("spots weak pins", () => {
    expect(["1234", "0000", "9876", "1212", "1990", "2580", "123456", "777777"].every(isWeakPin)).toBe(true);
    expect(["4831", "907215", "3052"].some(isWeakPin)).toBe(false);
  });
  it("generates pins of the right length", () => {
    const p = generatePins(6, 50);
    expect(p).toHaveLength(50);
    expect(p.every((x) => /^\d{6}$/.test(x) && !isWeakPin(x))).toBe(true);
    expect(generatePins(2, 1)[0]).toHaveLength(4);
  });
  it("draws random strings from the chosen sets", () => {
    const r = randomStrings({ length: 32, count: 3, lower: true, digits: true, noLookalikes: true });
    expect(r.strings.every((s) => /^[a-km-np-z2-9]{32}$/.test(s))).toBe(true);
    expect(r.poolSize).toBe(32);
    expect(r.bits).toBe(160);
    expect(randomStrings({ length: 5, count: 1, custom: "AB" }).strings[0]).toMatch(/^[AB]{5}$/);
    expect(() => randomStrings({ length: 5, count: 1 })).toThrow(/at least one/);
  });
});

describe("text redactor", () => {
  it("hides personal details and counts them", () => {
    const t = "Mail ada@example.com or call +44 20 7946 0958. Card 4111 1111 1111 1111, order 1234 5678 9012 3456. IP 10.0.0.1, SSN 123-45-6789, IBAN DE89 3704 0044 0532 0130 00. Bye Ada Lovelace.";
    const r = redactText(t, { kinds: ["email", "phone", "card", "ip", "ssn", "iban", "custom"], words: ["Ada Lovelace"], style: "label" });
    expect(r.output).toBe("Mail [EMAIL] or call [PHONE]. Card [CARD], order 1234 5678 9012 3456. IP [IP], SSN [SSN], IBAN [IBAN]. Bye [CUSTOM].");
    expect(r.counts).toEqual({ email: 1, phone: 1, card: 1, ip: 1, ssn: 1, iban: 1, custom: 1 });
    expect(redactText("a@b.co", { kinds: ["email"] }).output).toBe("██████");
    expect(redactText("See https://x.com/u/ada@example.com", { kinds: ["url", "email"], style: "label" }).output).toBe("See [URL]");
  });
});

describe("passphrases", () => {
  it("uses a clean word list", () => {
    expect(PASSPHRASE_WORDS.length).toBeGreaterThanOrEqual(900);
    expect(PASSPHRASE_WORDS.every((w) => /^[a-z]{3,9}$/.test(w))).toBe(true);
  });
  it("builds passphrases with the right shape and entropy", () => {
    const p = makePassphrase({ words: 5, sep: "-", capitalize: true, number: true });
    expect(p.phrase.split("-")).toHaveLength(5);
    expect(p.phrase).toMatch(/^([A-Z][a-z]+\d?-){4}[A-Z][a-z]+\d?$/);
    expect(p.phrase.replace(/\D/g, "")).toHaveLength(1);
    expect(makePassphrase({ words: 5 }).bits).toBe(Math.round(5 * Math.log2(PASSPHRASE_WORDS.length)));
    expect(makePassphrase({ words: 1 }).phrase.split("-")).toHaveLength(3);
    expect(crackTime(80)).toMatch(/thousand years|million years/);
    expect(crackTime(10)).toBe("under a second");
  });
});

describe("key generation", () => {
  const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const readU32 = (b: Uint8Array, o: number) => new DataView(b.buffer, b.byteOffset).getUint32(o);
  it("builds OpenSSH public keys and fingerprints for every algorithm", async () => {
    for (const alg of ["ed25519", "ecdsa-p256", "ecdsa-p384", "rsa-2048"] as const) {
      const k = await generateKeyMaterial(alg);
      const line = sshPublicLine(k, "me@laptop");
      const [type, data, comment] = line.split(" ");
      expect(comment).toBe("me@laptop");
      const blob = unb64(data);
      const tlen = readU32(blob, 0);
      expect(new TextDecoder().decode(blob.slice(4, 4 + tlen))).toBe(type);
      expect(await sshFingerprint(k)).toMatch(/^SHA256:[A-Za-z0-9+/]{43}$/);
    }
  }, 60000);
  it("writes a well-formed openssh-key-v1 private key", async () => {
    const k = await generateKeyMaterial("ed25519");
    const text = sshPrivateKey(k, "c", 0x01020304);
    const b = unb64(text.replace(/-----[^-]+-----|\n/g, ""));
    expect(new TextDecoder().decode(b.slice(0, 15))).toBe("openssh-key-v1\0");
    let o = 15;
    const str = () => {
      const n = readU32(b, o);
      const v = b.slice(o + 4, o + 4 + n);
      o += 4 + n;
      return v;
    };
    expect(new TextDecoder().decode(str())).toBe("none");
    expect(new TextDecoder().decode(str())).toBe("none");
    expect(str()).toHaveLength(0);
    expect(readU32(b, o)).toBe(1);
    o += 4;
    expect(str()).toEqual(sshPublicBlob(k));
    const priv = str();
    expect(priv.length % 8).toBe(0);
    expect([readU32(priv, 0), readU32(priv, 4)]).toEqual([0x01020304, 0x01020304]);
  });
  it("converts RSA keys to PKCS#1", async () => {
    const k = await generateKeyMaterial("rsa-2048");
    const p1 = pkcs8ToPkcs1(k.pkcs8);
    expect(p1[0]).toBe(0x30);
    expect(spkiToPkcs1(k.spki)[0]).toBe(0x30);
    expect(pem(new Uint8Array([1, 2, 3]), "X")).toBe("-----BEGIN X-----\nAQID\n-----END X-----\n");
    expect(concatBytes(new Uint8Array([1]), new Uint8Array([2, 3]))).toEqual(new Uint8Array([1, 2, 3]));
  }, 30000);
});

describe("exif helpers", () => {
  it("formats coordinates and settings", () => {
    expect(toDms(51.50735, true)).toBe("51°30′26.5″N");
    expect(toDms(-0.12776, false)).toBe("0°7′39.9″W");
    expect(formatExposure(0.004)).toBe("1/250 s");
    expect(formatExposure(2.5)).toBe("2.5 s");
    expect(formatExifValue("FNumber", 1.8)).toBe("f/1.8");
    expect(formatExifValue("FocalLength", 4.25)).toBe("4.3 mm");
    expect(formatExifValue("DateTimeOriginal", new Date("2026-03-15T09:30:00Z"))).toBe("2026-03-15 09:30:00");
    expect(formatExifValue("ExifImageWidth", 4032)).toBe("4032 px");
  });
});
