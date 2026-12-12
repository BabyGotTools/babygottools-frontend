/** Pure engines for the kit Security tools. Randomness only from crypto.getRandomValues; every function is unit-tested. */
export {};

/* -------------------------------------- Random -------------------------------------- */

/** Unbiased random integer in [0, n) from crypto.getRandomValues (rejection sampling). */
export function randomBelow(n: number, rand: (buf: Uint32Array) => Uint32Array = (b) => crypto.getRandomValues(b)): number {
  if (n <= 0 || n > 2 ** 32) throw new Error("Range out of bounds.");
  const limit = Math.floor(2 ** 32 / n) * n;
  const buf = new Uint32Array(1);
  for (;;) {
    const x = rand(buf)[0];
    if (x < limit) return x % n;
  }
}

/* --------------------------------------- TOTP --------------------------------------- */

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Base32 (RFC 4648) secret → bytes. Spaces, dashes, padding and case are ignored. */
export function base32ToBytes(secret: string): Uint8Array {
  const s = secret.replace(/[\s=-]/g, "").toUpperCase();
  if (!s) throw new Error("Enter the secret key (letters A–Z and digits 2–7).");
  const out: number[] = [];
  let bits = 0;
  let val = 0;
  for (const ch of s) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error(`“${ch}” can't be in a secret key. Secrets use only A–Z and 2–7.`);
    val = (val << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((val >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export const bytesToBase32 = (b: Uint8Array) => {
  let out = "";
  let bits = 0;
  let val = 0;
  for (const x of b) {
    val = (val << 8) | x;
    bits += 8;
    while (bits >= 5) {
      out += B32[(val >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits) out += B32[(val << (5 - bits)) & 31];
  return out;
};

export type OtpAlgorithm = "SHA-1" | "SHA-256" | "SHA-512";

/** HOTP (RFC 4226). */
export async function hotp(secret: Uint8Array, counter: number, digits = 6, algorithm: OtpAlgorithm = "SHA-1"): Promise<string> {
  const msg = new Uint8Array(8);
  let c = counter;
  for (let i = 7; i >= 0; i--) {
    msg[i] = c & 255;
    c = Math.floor(c / 256);
  }
  const key = await crypto.subtle.importKey("raw", secret.slice().buffer as ArrayBuffer, { name: "HMAC", hash: algorithm }, false, ["sign"]);
  const h = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const o = h[h.length - 1] & 15;
  const bin = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(bin % 10 ** digits).padStart(digits, "0");
}

/** TOTP (RFC 6238): the code for a moment, and seconds left before it changes. */
export async function totp(secret: Uint8Array, timeMs: number, o: { period?: number; digits?: number; algorithm?: OtpAlgorithm } = {}) {
  const period = o.period ?? 30;
  const t = Math.floor(timeMs / 1000);
  return { code: await hotp(secret, Math.floor(t / period), o.digits ?? 6, o.algorithm ?? "SHA-1"), remaining: period - (t % period) };
}

export interface OtpAuth {
  secret: string;
  issuer: string;
  account: string;
  algorithm: OtpAlgorithm;
  digits: number;
  period: number;
}

/** Read an otpauth://totp/… link (from a setup QR code). */
export function parseOtpauth(uri: string): OtpAuth {
  let u: URL;
  try {
    u = new URL(uri.trim());
  } catch {
    throw new Error("That isn't an otpauth:// link.");
  }
  if (u.protocol !== "otpauth:") throw new Error("That isn't an otpauth:// link.");
  if (u.host.toLowerCase() !== "totp") throw new Error("Only time-based (TOTP) codes are supported; this link is for counter-based HOTP codes.");
  const label = decodeURIComponent(u.pathname.replace(/^\//, ""));
  const [first, ...rest] = label.split(":");
  const account = rest.length ? rest.join(":").trim() : first.trim();
  const issuer = u.searchParams.get("issuer") ?? (rest.length ? first.trim() : "");
  const secret = u.searchParams.get("secret") ?? "";
  if (!secret) throw new Error("The link has no secret.");
  const alg = (u.searchParams.get("algorithm") ?? "SHA1").toUpperCase().replace(/^SHA(\d)/, "SHA-$1") as OtpAlgorithm;
  return { secret, issuer, account, algorithm: ["SHA-1", "SHA-256", "SHA-512"].includes(alg) ? alg : "SHA-1", digits: Number(u.searchParams.get("digits") ?? 6), period: Number(u.searchParams.get("period") ?? 30) };
}

/** Build an otpauth:// link for a setup QR code. */
export function buildOtpauth(o: OtpAuth): string {
  const label = encodeURIComponent(o.issuer ? `${o.issuer}:${o.account}` : o.account);
  const q = new URLSearchParams({ secret: o.secret.replace(/[\s=-]/g, "").toUpperCase() });
  if (o.issuer) q.set("issuer", o.issuer);
  if (o.algorithm !== "SHA-1") q.set("algorithm", o.algorithm.replace("-", ""));
  if (o.digits !== 6) q.set("digits", String(o.digits));
  if (o.period !== 30) q.set("period", String(o.period));
  return `otpauth://totp/${label}?${q.toString()}`;
}

/* ---------------------------------- File encryption --------------------------------- */

const FILE_MAGIC = new TextEncoder().encode("BGTF1");
export const FILE_ITERATIONS = 600_000;

async function fileKey(password: string, salt: Uint8Array, iterations: number) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt.slice().buffer as ArrayBuffer, iterations, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

/** Encrypt a file with a password: BGTF1 · iterations · salt · iv · AES-256-GCM(name + data). */
export async function encryptFileBytes(data: Uint8Array, name: string, password: string, iterations = FILE_ITERATIONS): Promise<Uint8Array> {
  if (!password) throw new Error("Choose a password.");
  const nameBytes = new TextEncoder().encode(name.slice(0, 200));
  const plain = new Uint8Array(2 + nameBytes.length + data.length);
  plain[0] = nameBytes.length >> 8;
  plain[1] = nameBytes.length & 255;
  plain.set(nameBytes, 2);
  plain.set(data, 2 + nameBytes.length);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await fileKey(password, salt, iterations);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain));
  const out = new Uint8Array(5 + 4 + 16 + 12 + ct.length);
  out.set(FILE_MAGIC, 0);
  new DataView(out.buffer).setUint32(5, iterations);
  out.set(salt, 9);
  out.set(iv, 25);
  out.set(ct, 37);
  return out;
}

/** Decrypt a file made by encryptFileBytes. */
export async function decryptFileBytes(bytes: Uint8Array, password: string): Promise<{ name: string; data: Uint8Array }> {
  if (bytes.length < 37 + 16 || !FILE_MAGIC.every((b, i) => bytes[i] === b)) throw new Error("This file wasn't encrypted with Encrypt File, so it can't be opened here.");
  if (!password) throw new Error("Enter the password.");
  const iterations = new DataView(bytes.buffer, bytes.byteOffset).getUint32(5);
  if (iterations < 1000 || iterations > 10_000_000) throw new Error("The file header is damaged.");
  const key = await fileKey(password, bytes.slice(9, 25), iterations);
  let plain: Uint8Array;
  try {
    plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(25, 37) }, key, bytes.slice(37)));
  } catch {
    throw new Error("Wrong password, or the file has been changed since it was encrypted.");
  }
  const n = (plain[0] << 8) | plain[1];
  return { name: new TextDecoder().decode(plain.slice(2, 2 + n)), data: plain.slice(2 + n) };
}

/** Rough password strength for feedback (not a guarantee). */
export function passwordStrength(pw: string): { bits: number; label: "Too short" | "Weak" | "Fair" | "Strong" | "Very strong" } {
  if (pw.length < 8) return { bits: 0, label: "Too short" };
  const pool = (/[a-z]/.test(pw) ? 26 : 0) + (/[A-Z]/.test(pw) ? 26 : 0) + (/\d/.test(pw) ? 10 : 0) + (/[^A-Za-z0-9]/.test(pw) ? 32 : 0);
  const unique = new Set(pw).size;
  const bits = Math.round(Math.min(pw.length, unique * 1.5) * Math.log2(Math.max(pool, 2)));
  return { bits, label: bits < 40 ? "Weak" : bits < 60 ? "Fair" : bits < 80 ? "Strong" : "Very strong" };
}

/* ------------------------------------ PINs, strings ---------------------------------- */

const COMMON_PINS = new Set("1234 0000 1111 1212 7777 1004 2000 4444 2222 6969 9999 3333 5555 6666 1122 1313 8888 4321 2001 1010 2580 0852 1230 0123 123456 000000 111111 654321 121212 112233".split(" "));

/** A PIN that is easy to guess: common, all one digit, a run like 1234 or 9876, a repeated pair, or a year. */
export function isWeakPin(pin: string): boolean {
  if (COMMON_PINS.has(pin) || /^(\d)\1+$/.test(pin)) return true;
  const d = [...pin].map(Number);
  const step = d[1] - d[0];
  if (Math.abs(step) === 1 && d.every((x, i) => i === 0 || x - d[i - 1] === step)) return true;
  if (pin.length % 2 === 0 && pin === pin.slice(0, 2).repeat(pin.length / 2)) return true;
  if (pin.length === 4 && /^(19|20)\d\d$/.test(pin)) return true;
  return false;
}

/** Random numeric PINs, optionally skipping easy-to-guess ones. */
export function generatePins(length: number, count: number, avoidWeak = true, rand?: (b: Uint32Array) => Uint32Array): string[] {
  const n = Math.min(12, Math.max(4, Math.floor(length)));
  return Array.from({ length: Math.min(100, Math.max(1, Math.floor(count))) }, () => {
    for (;;) {
      const pin = Array.from({ length: n }, () => String(randomBelow(10, rand))).join("");
      if (!avoidWeak || !isWeakPin(pin)) return pin;
    }
  });
}

export const CHARSETS = { lower: "abcdefghijklmnopqrstuvwxyz", upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ", digits: "0123456789", symbols: "!@#$%^&*()-_=+[]{};:,.?/~" };
const LOOKALIKES = /[Il1O0o]/g;

/** Random strings from chosen character sets, with the entropy each string carries. */
export function randomStrings(o: { length: number; count: number; lower?: boolean; upper?: boolean; digits?: boolean; symbols?: boolean; custom?: string; noLookalikes?: boolean }, rand?: (b: Uint32Array) => Uint32Array) {
  let pool = (o.lower ? CHARSETS.lower : "") + (o.upper ? CHARSETS.upper : "") + (o.digits ? CHARSETS.digits : "") + (o.symbols ? CHARSETS.symbols : "") + (o.custom ?? "");
  if (o.noLookalikes) pool = pool.replace(LOOKALIKES, "");
  const chars = [...new Set(Array.from(pool))];
  if (!chars.length) throw new Error("Choose at least one set of characters.");
  const len = Math.min(1024, Math.max(1, Math.floor(o.length)));
  const strings = Array.from({ length: Math.min(500, Math.max(1, Math.floor(o.count))) }, () => Array.from({ length: len }, () => chars[randomBelow(chars.length, rand)]).join(""));
  return { strings, bits: Math.round(len * Math.log2(chars.length)), poolSize: chars.length };
}

/* ------------------------------------- Redaction ------------------------------------ */

export type RedactKind = "email" | "phone" | "card" | "ip" | "url" | "iban" | "ssn" | "custom";
export const REDACT_LABELS: Record<RedactKind, string> = { email: "Email addresses", phone: "Phone numbers", card: "Card numbers", ip: "IP addresses", url: "Links", iban: "IBANs", ssn: "US Social Security numbers", custom: "Your words" };

const luhn = (digits: string) => {
  let sum = 0;
  [...digits].reverse().forEach((d, i) => {
    let n = Number(d);
    if (i % 2) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  });
  return sum % 10 === 0;
};

const REDACT_PATTERNS: [RedactKind, RegExp, ((m: string) => boolean)?][] = [
  ["url", /\bhttps?:\/\/[^\s<>"')\]]+/gi],
  ["email", /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g],
  ["iban", /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/g],
  ["card", /\b(?:\d[ -]?){12,18}\d\b/g, (m) => luhn(m.replace(/\D/g, ""))],
  ["ssn", /\b\d{3}-\d{2}-\d{4}\b/g],
  ["ip", /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g],
  ["phone", /(?<!\w)(?<!\d\.)\+?\(?\d{1,4}\)?(?:[ .-]?\(?\d{2,4}\)?){2,4}(?!\w)(?!\.\d)/g, (m) => m.replace(/\D/g, "").length >= 7 && m.replace(/\D/g, "").length <= 15],
];

/** Black out personal details. Links go first, so an email inside a link is hidden with the link. */
export function redactText(text: string, o: { kinds: RedactKind[]; words?: string[]; style?: "block" | "label" | "stars" }): { output: string; counts: Partial<Record<RedactKind, number>> } {
  const counts: Partial<Record<RedactKind, number>> = {};
  const mask = (m: string, kind: RedactKind) => {
    counts[kind] = (counts[kind] ?? 0) + 1;
    return o.style === "label" ? `[${kind.toUpperCase()}]` : o.style === "stars" ? "*".repeat(Math.min(12, m.length)) : "█".repeat(Math.min(24, Array.from(m).length));
  };
  let out = text;
  for (const [kind, re, ok] of REDACT_PATTERNS) {
    if (!o.kinds.includes(kind)) continue;
    out = out.replace(re, (m) => (ok && !ok(m) ? m : /█|\[[A-Z]+\]/.test(m) ? m : mask(m, kind)));
  }
  const words = (o.words ?? []).map((w) => w.trim()).filter(Boolean).sort((a, b) => b.length - a.length);
  if (o.kinds.includes("custom") && words.length) {
    const re = new RegExp(words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "gi");
    out = out.replace(re, (m) => mask(m, "custom"));
  }
  return { output: out, counts };
}

/* ------------------------------------ Passphrases ----------------------------------- */

/** Our own list of short, common, easy-to-spell English words (duplicates removed at load). */
const WORDS_RAW =
  "able acid acorn actor adapt admit adult agent agree ahead aisle alarm album alert alien alley allow almond alpha amber amount angle ankle anvil apple april apron arch arena argue armor army arrow artist ashes asleep atlas atom attic audio autumn avocado awake award axis " +
  "baby bacon badge bagel baker balance balcony ball bamboo banana band banjo bank barn barrel basil basket batch beach beacon beagle beam bean bear beard beaver bedroom beef beetle begin bell belt bench berry bicycle bingo birch bird biscuit bison blade blanket blaze blend blink block bloom blossom blue blush board boat body bolt bonus book boost booth border bottle boulder bounce bowl boxer brain branch brass brave bread breeze brick bride bridge brief bright broom brown brush bubble bucket budget buffalo bugle build bulb bunch bundle bunny burger butter button buzz " +
  "cabin cable cactus cake calm camel camera camp canal candle candy canoe canvas canyon cape captain caramel carbon card cargo carpet carrot cart castle catalog cattle cave cedar celery cello cement cereal chair chalk champion channel chapter charcoal charm chart cheek cheese cherry chess chest chicken chief chimney chip choice chorus cider cinema circle circus citrus city claim clam clap clay clean clerk cliff climb clock cloth cloud clover clown club coach coast cobalt cocoa coconut coffee coin comet comfort compass cookie copper coral corner cotton couch country coyote crab craft crane crater crayon cream credit creek crew cricket crisp crowd crown crumb crystal cube cucumber cupboard curtain cushion cycle " +
  "daisy dance dawn deer delta denim desert design desk detail dial diamond diary diesel dinner dipper direct dish dock dolphin domain donkey door dough dove dragon drama drawer dream dress drift drill drink drum duck dune dust eagle earth easel echo eclipse edge eight elbow elder elephant elevator elk elm ember emerald empire energy engine envelope equal escape essay evening event exact exit extra fabric falcon family fancy farm feast feather fence fern ferry festival fiber field fiesta figure film finch finger fire fish flag flame flash flock flower flute focus foam fog folder forest fork fossil fountain fox frame fresh frog frost fruit fudge funnel " +
  "gadget galaxy gallon game garage garden garlic gate gauge gecko gentle giant ginger giraffe glacier glass glide globe glove glow goat golden goose gorilla gospel grain granite grape graph grass gravel gravy green grid grill grove guard guest guide guitar gull gust habit hammer hamster handle harbor harp harvest hawk hazel heart hedge helmet herb hero heron hiking hill hinge history hobby hockey honey hood hook horizon horse hotel house humor hunter husky " +
  "iceberg icon idea igloo image index indigo infant ink insect island ivory jacket jaguar jam jar jazz jeans jelly jewel jigsaw jockey joke journal journey judge juice jumbo jungle juniper kayak kernel kettle key kidney king kiosk kitchen kite kitten kiwi knee knife knight knot koala label ladder lagoon lake lamb lamp lantern laptop lark laser latch lava lawn layer leaf ledge lemon lens leopard letter lettuce level lever library license lift lily lime linen lion liquid list lizard llama lobster locker lodge logic lotus lucky lumber lunar lunch lyric " +
  "machine magnet mail maize mammal mango manor maple marble march market marsh mask meadow medal melody melon member memory mental menu merit metal meteor method middle milk mill mineral minute mirror mist mitten model moment monkey month moon moose morning mosaic moss motor mountain mouse muffin mule museum music mustard myth nail napkin nation native nature navy nectar needle nest net nickel night ninja noble noodle north notebook novel number nut nutmeg " +
  "oak oasis oat ocean octopus office olive omelet onion opera orange orbit orchard orchid organ otter outfit oval oven owl oxygen oyster paddle page paint palace palm panda panel panther paper parade parcel parrot party pasta pastry patch path patrol peach peanut pear pebble pecan pelican pencil penguin pepper petal phone photo piano picnic picture pigeon pillow pilot pine pink pirate pistachio pizza planet plant plate plaza plum pocket poem polar pond pony popcorn poppy porch portal potato pottery powder prairie prism prize prune puffin pulse pumpkin puppet puppy purple puzzle pyramid " +
  "quail quarter quartz queen quest quiet quill quilt quiz rabbit raccoon radar radio radish raft rail rain rainbow raisin rally ranch range raven razor reason recipe record reef relay remote rescue rhythm ribbon rice ridge river road robin robot rocket rodeo roof room rooster root rope rose route rover ruby rudder rugby ruler runway rustic " +
  "saddle safari saffron sail salad salmon salt sample sand sapphire satin saucer savanna scale scarf scene school science scooter scout sea seal season seed shadow shark sheep shelf shell shelter sherbet shield ship shirt shore shovel shower shrimp sierra signal silk silver singer siren sketch skiff skirt sky slate sled sleeve slice slope smile smoke snack snail snake snow soap soccer sock sofa solar soldier sonic soup south spark sparrow spice spider spinach spiral spoon sport spring spruce square squid stable stage stairs stamp star station statue steam steel stem stereo stick stone stool storm story stove straw stream street string studio sugar summit sun sunset supper surf swallow swan sweater swing symbol syrup " +
  "table tablet tackle taco tail talent tango tank tape target tavern tea teacher temple tennis tent thimble thistle thread throne thunder ticket tide tiger timber tiny toast toffee token tomato tool topaz torch tortoise tower town toy track tractor trail train tram travel tray treasure tree trend tribe trophy trout truck trumpet trunk tulip tuna tunnel turkey turtle tuxedo twig twin " +
  "umbrella uncle unicorn unit urban usher valley valve vanilla vapor vase velvet vendor venture verse vessel vest village vine vintage violet violin visa visitor vivid voice volcano voyage waffle wagon walnut walrus wand warm water wave wax weather weaver wedge whale wheat wheel whisker whistle willow window wing winter wire wizard wolf wonder wood wool world worm wren yacht yard yarn year yellow yoga yogurt zebra zero zigzag zinc zipper zone zoom";
export const PASSPHRASE_WORDS = [...new Set(WORDS_RAW.split(" ").filter(Boolean))];

/** A random passphrase and its entropy. Numbers and capitals add a little; length adds most. */
export function makePassphrase(o: { words: number; sep?: string; capitalize?: boolean; number?: boolean }, rand?: (b: Uint32Array) => Uint32Array): { phrase: string; bits: number } {
  const n = Math.min(12, Math.max(3, Math.floor(o.words)));
  let parts = Array.from({ length: n }, () => PASSPHRASE_WORDS[randomBelow(PASSPHRASE_WORDS.length, rand)]);
  if (o.capitalize) parts = parts.map((w) => w[0].toUpperCase() + w.slice(1));
  let bits = n * Math.log2(PASSPHRASE_WORDS.length);
  if (o.number) {
    const i = randomBelow(n, rand);
    parts[i] += String(randomBelow(10, rand));
    bits += Math.log2(10 * n);
  }
  return { phrase: parts.join(o.sep ?? "-"), bits: Math.round(bits) };
}

/** Very rough time to guess at a given rate (default 10 billion guesses a second). */
export function crackTime(bits: number, perSecond = 1e10): string {
  const s = 2 ** bits / 2 / perSecond;
  const units: [number, string][] = [[3.15e7 * 1e9, "billion years"], [3.15e7 * 1e6, "million years"], [3.15e7 * 1000, "thousand years"], [3.15e7, "years"], [86400, "days"], [3600, "hours"], [60, "minutes"], [1, "seconds"]];
  for (const [u, name] of units) if (s >= u) return `about ${Math.round(s / u).toLocaleString("en-US")} ${name}`;
  return "under a second";
}

/* --------------------------------------- Keys --------------------------------------- */

const b64 = (b: Uint8Array) => {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
export const pem = (der: Uint8Array, label: string) => `-----BEGIN ${label}-----\n${b64(der).match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----\n`;

/** SSH wire format helpers (RFC 4251). */
const u32 = (n: number) => new Uint8Array([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
const sshString = (b: Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : b;
  return concatBytes(u32(bytes.length), bytes);
};
const mpint = (b: Uint8Array) => {
  let i = 0;
  while (i < b.length - 1 && b[i] === 0) i++;
  const v = b.slice(i);
  return sshString(v[0] & 0x80 ? concatBytes(new Uint8Array([0]), v) : v);
};
export function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export type KeyAlg = "ed25519" | "ecdsa-p256" | "ecdsa-p384" | "rsa-2048" | "rsa-3072" | "rsa-4096";
export const KEY_ALGS: { value: KeyAlg; label: string }[] = [
  { value: "ed25519", label: "Ed25519 (recommended)" },
  { value: "ecdsa-p256", label: "ECDSA P-256" },
  { value: "ecdsa-p384", label: "ECDSA P-384" },
  { value: "rsa-2048", label: "RSA 2048" },
  { value: "rsa-3072", label: "RSA 3072" },
  { value: "rsa-4096", label: "RSA 4096" },
];

const keyGenParams = (alg: KeyAlg): AlgorithmIdentifier | RsaHashedKeyGenParams | EcKeyGenParams =>
  alg === "ed25519"
    ? { name: "Ed25519" }
    : alg.startsWith("ecdsa")
      ? { name: "ECDSA", namedCurve: alg === "ecdsa-p256" ? "P-256" : "P-384" }
      : { name: "RSASSA-PKCS1-v1_5", modulusLength: Number(alg.slice(4)), publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };

export interface KeyMaterial {
  alg: KeyAlg;
  pkcs8: Uint8Array;
  spki: Uint8Array;
  jwkPrivate: JsonWebKey;
  jwkPublic: JsonWebKey;
  rawPublic?: Uint8Array;
}

/** Generate a key pair and export it in every form the generators need. */
export async function generateKeyMaterial(alg: KeyAlg): Promise<KeyMaterial> {
  const pair = (await crypto.subtle.generateKey(keyGenParams(alg) as EcKeyGenParams, true, ["sign", "verify"])) as CryptoKeyPair;
  const [pkcs8, spki, jwkPrivate, jwkPublic] = await Promise.all([
    crypto.subtle.exportKey("pkcs8", pair.privateKey),
    crypto.subtle.exportKey("spki", pair.publicKey),
    crypto.subtle.exportKey("jwk", pair.privateKey),
    crypto.subtle.exportKey("jwk", pair.publicKey),
  ]);
  const rawPublic = alg.startsWith("rsa") ? undefined : new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  return { alg, pkcs8: new Uint8Array(pkcs8), spki: new Uint8Array(spki), jwkPrivate, jwkPublic, rawPublic };
}

const sshType = (alg: KeyAlg) => (alg === "ed25519" ? "ssh-ed25519" : alg === "ecdsa-p256" ? "ecdsa-sha2-nistp256" : alg === "ecdsa-p384" ? "ecdsa-sha2-nistp384" : "ssh-rsa");

/** The public key blob OpenSSH uses (and fingerprints). */
export function sshPublicBlob(k: KeyMaterial): Uint8Array {
  const t = sshType(k.alg);
  if (k.alg === "ed25519") return concatBytes(sshString(t), sshString(k.rawPublic!));
  if (k.alg.startsWith("ecdsa")) return concatBytes(sshString(t), sshString(k.alg === "ecdsa-p256" ? "nistp256" : "nistp384"), sshString(k.rawPublic!));
  return concatBytes(sshString(t), mpint(fromB64url(k.jwkPublic.e!)), mpint(fromB64url(k.jwkPublic.n!)));
}

/** "ssh-ed25519 AAAA… comment", ready for authorized_keys or GitHub. */
export const sshPublicLine = (k: KeyMaterial, comment = "") => `${sshType(k.alg)} ${b64(sshPublicBlob(k))}${comment ? " " + comment : ""}`;

/** OpenSSH SHA256 fingerprint, as ssh-keygen -l shows it. */
export async function sshFingerprint(k: KeyMaterial): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", sshPublicBlob(k).slice().buffer as ArrayBuffer));
  return "SHA256:" + b64(h).replace(/=+$/, "");
}

/** Unencrypted OpenSSH private key (openssh-key-v1). */
export function sshPrivateKey(k: KeyMaterial, comment = "", check = crypto.getRandomValues(new Uint32Array(1))[0]): string {
  const t = sshType(k.alg);
  let body: Uint8Array;
  if (k.alg === "ed25519") {
    const seed = k.pkcs8.slice(k.pkcs8.length - 32);
    body = concatBytes(sshString(t), sshString(k.rawPublic!), sshString(concatBytes(seed, k.rawPublic!)));
  } else if (k.alg.startsWith("ecdsa")) {
    body = concatBytes(sshString(t), sshString(k.alg === "ecdsa-p256" ? "nistp256" : "nistp384"), sshString(k.rawPublic!), mpint(fromB64url(k.jwkPrivate.d!)));
  } else {
    const j = k.jwkPrivate;
    body = concatBytes(sshString(t), mpint(fromB64url(j.n!)), mpint(fromB64url(j.e!)), mpint(fromB64url(j.d!)), mpint(fromB64url(j.qi!)), mpint(fromB64url(j.p!)), mpint(fromB64url(j.q!)));
  }
  let priv = concatBytes(u32(check), u32(check), body, sshString(comment));
  const padLen = (8 - (priv.length % 8)) % 8;
  priv = concatBytes(priv, Uint8Array.from({ length: padLen }, (_, i) => i + 1));
  const blob = concatBytes(new TextEncoder().encode("openssh-key-v1\0"), sshString("none"), sshString("none"), sshString(""), u32(1), sshString(sshPublicBlob(k)), sshString(priv));
  return `-----BEGIN OPENSSH PRIVATE KEY-----\n${b64(blob).match(/.{1,70}/g)!.join("\n")}\n-----END OPENSSH PRIVATE KEY-----\n`;
}

/* Minimal DER reading, to pull PKCS#1 out of PKCS#8/SPKI for "BEGIN RSA … KEY" output. */
function derElement(b: Uint8Array, at: number): { tag: number; start: number; end: number } {
  const tag = b[at];
  let len = b[at + 1];
  let off = at + 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + b[off + i];
    off += n;
  }
  return { tag, start: off, end: off + len };
}
/** PKCS#8 RSA private key → PKCS#1 RSAPrivateKey. */
export function pkcs8ToPkcs1(pkcs8: Uint8Array): Uint8Array {
  const seq = derElement(pkcs8, 0);
  const version = derElement(pkcs8, seq.start);
  const algo = derElement(pkcs8, version.end);
  const octet = derElement(pkcs8, algo.end);
  if (octet.tag !== 0x04) throw new Error("Not a PKCS#8 private key.");
  return pkcs8.slice(octet.start, octet.end);
}
/** SPKI RSA public key → PKCS#1 RSAPublicKey. */
export function spkiToPkcs1(spki: Uint8Array): Uint8Array {
  const seq = derElement(spki, 0);
  const algo = derElement(spki, seq.start);
  const bits = derElement(spki, algo.end);
  if (bits.tag !== 0x03) throw new Error("Not an SPKI public key.");
  return spki.slice(bits.start + 1, bits.end);
}

/* --------------------------------------- EXIF -------------------------------------- */

/** Decimal degrees → 51°30′26.6″N style. */
export function toDms(deg: number, lat: boolean): string {
  const hemi = lat ? (deg >= 0 ? "N" : "S") : deg >= 0 ? "E" : "W";
  const a = Math.abs(deg);
  const d = Math.floor(a);
  const mFloat = (a - d) * 60;
  const m = Math.floor(mFloat);
  const s = (mFloat - m) * 60;
  return `${d}°${m}′${s.toFixed(1)}″${hemi}`;
}

/** Exposure time in seconds → 1/250 s. */
export const formatExposure = (s: number) => (s >= 1 ? `${Number(s.toFixed(1))} s` : `1/${Math.round(1 / s)} s`);

/** Human labels for the EXIF fields people care about, grouped. */
export const EXIF_GROUPS: [string, [string, string][]][] = [
  ["Camera", [["Make", "Make"], ["Model", "Model"], ["LensModel", "Lens"], ["Software", "Software"], ["BodySerialNumber", "Camera serial number"]]],
  ["Photo", [["DateTimeOriginal", "Taken"], ["ExposureTime", "Shutter speed"], ["FNumber", "Aperture"], ["ISO", "ISO"], ["FocalLength", "Focal length"], ["FocalLengthIn35mmFormat", "Focal length (35 mm)"], ["Flash", "Flash"], ["WhiteBalance", "White balance"]]],
  ["Image", [["ExifImageWidth", "Width"], ["ExifImageHeight", "Height"], ["Orientation", "Orientation"], ["ColorSpace", "Colour space"]]],
  ["Author", [["Artist", "Artist"], ["Copyright", "Copyright"], ["ImageDescription", "Description"], ["OwnerName", "Owner"]]],
];

/** Format one EXIF value for display. */
export function formatExifValue(key: string, v: unknown): string {
  if (v instanceof Date) return v.toISOString().replace("T", " ").replace(/\.\d+Z$/, "");
  if (key === "ExposureTime" && typeof v === "number") return formatExposure(v);
  if (key === "FNumber" && typeof v === "number") return `f/${Number(v.toFixed(1))}`;
  if ((key === "FocalLength" || key === "FocalLengthIn35mmFormat") && typeof v === "number") return `${Number(v.toFixed(1))} mm`;
  if (key.endsWith("Width") || key.endsWith("Height")) return `${v} px`;
  if (v instanceof Uint8Array || ArrayBuffer.isView(v)) return `${(v as Uint8Array).length} bytes of data`;
  if (Array.isArray(v)) return v.join(", ");
  if (v && typeof v === "object") return JSON.stringify(v);
  return String(v);
}
