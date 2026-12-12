/** Kit Security tools: compact definitions, expanded in data/devTools.ts (hub filter "Security & Tokens"). */
import type { KitToolDef } from "./defineKitTool";

export const kitSecurityDefs: KitToolDef[] = [
  {
    slug: "totp-generator",
    title: "2FA Code Generator (TOTP)",
    desc: "Live authenticator codes from a secret or otpauth:// link, plus setup QR codes.",
    heroDesc:
      "Paste a two-factor secret key or an otpauth:// link and see the current 6-digit code count down, exactly as Google Authenticator, Authy or 1Password would show it. Developers can also generate a new secret and its setup QR code to test their own 2FA login.",
    icon: "pin",
    category: "security",
    subject: "Your secret key",
    tags: ["totp", "2fa code generator", "authenticator", "google authenticator", "otp", "two factor", "otpauth"],
    related: ["base32-encoder", "password-generator", "qr-code-generator", "hash-generator"],
    faqs: [
      { q: "Is it safe to paste my 2FA secret here?", a: "The code is calculated in your browser and nothing is sent anywhere. Still, a 2FA secret is as sensitive as a password: use this for testing and recovery, and keep real secrets in an authenticator app." },
      { q: "Why doesn't my code match the app?", a: "Codes depend on the clock. Check that your device's time is set automatically; a difference of 30 seconds or more gives a different code." },
      { q: "What are SHA-256 and 8 digits for?", a: "Most services use SHA-1 with 6 digits every 30 seconds. A few use longer codes or a different hash; an otpauth:// link sets these for you." },
    ],
  },
  {
    slug: "encrypt-file",
    title: "Encrypt File",
    desc: "Lock any file with a password (AES-256-GCM).",
    heroDesc:
      "Choose a file and a password to get an encrypted copy that nobody can open without that password, for sending by email, storing in the cloud or keeping on a USB stick. Encryption uses AES-256-GCM with a key made from your password, and the file never leaves your device.",
    icon: "lock",
    category: "security",
    subject: "Your file and password",
    tags: ["encrypt file", "password protect file", "aes-256", "file encryption", "secure file", "lock file"],
    related: ["decrypt-file", "text-encryptor", "hash-generator", "passphrase-generator"],
    faqs: [
      { q: "What if I forget the password?", a: "The file can't be opened. There is no recovery and no back door; that's what makes it secure. Keep the password in a password manager." },
      { q: "How do I open the file again?", a: "Use Decrypt File on this site with the same password. The original file name is restored too." },
      { q: "How strong is it?", a: "AES-256-GCM, with the key derived from your password using PBKDF2 (600,000 rounds of SHA-256). With a long, unique password, guessing it is impractical; with a short one it isn't, so use a passphrase." },
    ],
  },
  {
    slug: "decrypt-file",
    title: "Decrypt File",
    desc: "Open a .enc file encrypted with Encrypt File.",
    heroDesc:
      "Open a file that was locked with Encrypt File: choose the .enc file, enter the password, and get the original back with its original name. Decryption happens in your browser, and a wrong password or a damaged file is reported clearly.",
    icon: "lock_open",
    category: "security",
    subject: "Your file and password",
    tags: ["decrypt file", "open encrypted file", "aes-256", "enc file", "unlock file"],
    related: ["encrypt-file", "text-encryptor", "hash-generator", "passphrase-generator"],
    faqs: [
      { q: "Can it open files encrypted with other programs?", a: "No. It reads the format made by Encrypt File on this site. Files from 7-Zip, VeraCrypt or GPG need those programs." },
      { q: "Why does it say the file has been changed?", a: "Encryption also seals the file: if even one byte is altered or the download was cut short, it refuses to open rather than give you corrupted data." },
    ],
  },
  {
    slug: "pin-generator",
    title: "PIN Generator",
    desc: "Random numeric PINs that avoid the easy-to-guess ones.",
    heroDesc:
      "Generate random 4 to 12 digit PINs for a phone, card, alarm or safe using your browser's secure random number generator. Easy-to-guess PINs like 1234, 0000, 1212, years and runs of digits are skipped unless you turn that off.",
    icon: "dialpad",
    category: "security",
    tags: ["pin generator", "random pin", "4 digit pin", "6 digit pin", "secure pin", "passcode"],
    related: ["password-generator", "passphrase-generator", "random-string", "totp-generator"],
    faqs: [
      { q: "4 or 6 digits?", a: "6 if you can: it has 100 times more combinations. A 4-digit PIN is fine where the device locks after a few wrong attempts." },
      { q: "Why avoid PINs like 1234 or 2580?", a: "A handful of PINs, such as 1234, 0000, 1111 and the straight line 2580 on a keypad, account for a large share of all PINs people choose, so they're tried first." },
    ],
  },
  {
    slug: "random-string",
    title: "Random String Generator",
    desc: "Random strings from any character set, made with a secure random generator.",
    heroDesc:
      "Generate random strings for test data, coupon codes, IDs or secrets: choose the length, how many, and which characters to use, including your own. Look-alike characters can be left out for codes people have to type, and each string's strength is shown in bits.",
    icon: "shuffle",
    category: "security",
    tags: ["random string generator", "random characters", "coupon codes", "random id", "alphanumeric", "secure random"],
    related: ["password-generator", "token-generator", "uuid-generator", "pin-generator"],
    faqs: [
      { q: "Is this random enough for secrets?", a: "Yes. It uses the browser's cryptographic random generator and picks each character without bias, so 128 bits or more is suitable for API keys and tokens." },
      { q: "Why leave out look-alike characters?", a: "I, l and 1, or O, 0 and o are easy to confuse when someone reads or types a code. Leaving them out avoids mistakes at a small cost in strength." },
    ],
  },
  {
    slug: "text-redactor",
    title: "Text Redactor",
    desc: "Black out emails, phone numbers, card numbers and names before sharing.",
    heroDesc:
      "Paste a support ticket, log, chat or document and hide the personal details before you share it: email addresses, phone numbers, card numbers (checked so ordinary numbers aren't hidden), IBANs, IP addresses, links and any names you list. Replace them with black bars, labels like [EMAIL] or stars.",
    icon: "visibility_off",
    category: "security",
    subject: "Your text",
    tags: ["redact text", "anonymize", "remove personal information", "pii", "gdpr", "mask emails", "redaction"],
    related: ["extract-emails", "extract-phone-numbers", "find-replace", "exif-stripper"],
    faqs: [
      { q: "Will it catch every personal detail?", a: "It catches common patterns reliably, but not everything: names, addresses and IDs from other countries need to be listed under “Also hide”. Always read the result before sharing." },
      { q: "Why wasn't a long number hidden as a card?", a: "Card numbers have a built-in check digit. Numbers that fail the check, like order numbers, are left alone so the text stays useful." },
    ],
  },
  {
    slug: "passphrase-generator",
    title: "Passphrase Generator",
    desc: "Memorable multi-word passphrases, generated securely.",
    heroDesc:
      "Make passphrases like maple-rocket-violin7-harbor-quilt: easy to remember and type, and hard to guess. Words are picked at random with your browser's secure generator, and the strength and time to guess each one are shown so you can choose how many words you need.",
    icon: "password",
    category: "security",
    tags: ["passphrase generator", "diceware", "memorable password", "random words", "strong password", "master password"],
    related: ["password-generator", "pin-generator", "random-string", "encrypt-file"],
    faqs: [
      { q: "How many words should I use?", a: "Five words is strong for most accounts. Use six or more for a password manager's master password or anything that protects many other accounts." },
      { q: "Is a passphrase really as strong as a random password?", a: "Strength comes from the number of possible combinations. Five random words from this list give about 50 bits; each extra word adds about 10. A random 12-character password gives about 70 bits but is much harder to remember." },
      { q: "Can I pick words myself?", a: "Don't: words people choose are far easier to guess. The randomness is what makes a passphrase strong." },
    ],
  },
  {
    slug: "key-pair-generator",
    title: "Key Pair Generator",
    desc: "Ed25519, RSA and ECDSA keys as PEM, JWK and OpenSSH.",
    heroDesc:
      "Generate a public and private key pair in your browser (Ed25519, ECDSA P-256 or P-384, or RSA 2048 to 4096 bits) and get it in every common format: PEM (PKCS#8 and SPKI), JSON Web Key, and an OpenSSH public key with its fingerprint. Useful for signing tokens, testing TLS code and configuring services.",
    icon: "key",
    category: "security",
    subject: "Your keys",
    tags: ["key pair generator", "ed25519", "ecdsa", "rsa key", "pem", "jwk", "public key", "private key"],
    related: ["ssh-key-generator", "rsa-key-generator", "jwt-generator", "hash-generator"],
    faqs: [
      { q: "Which algorithm should I choose?", a: "Ed25519 for anything new: small keys, fast and secure. Use ECDSA P-256 where Ed25519 isn't supported (some cloud and browser APIs), and RSA for older systems that need it." },
      { q: "Are the keys stored anywhere?", a: "No. They're generated by your browser's WebCrypto and only shown on this page. Copy or download the private key now; reloading the page loses it." },
      { q: "What is a JWK?", a: "JSON Web Key: the same key written as JSON, used by JWT libraries and JWKS endpoints. Publish only the public JWK." },
    ],
  },
  {
    slug: "rsa-key-generator",
    title: "RSA Key Generator",
    desc: "2048 to 4096-bit RSA keys in PEM (PKCS#8, SPKI and PKCS#1).",
    heroDesc:
      "Generate an RSA key pair in your browser at 2048, 3072 or 4096 bits and download it as PEM, in the modern PKCS#8 and SPKI formats or the older PKCS#1 “BEGIN RSA PRIVATE KEY” format that some libraries and servers still expect, plus a JWK and an OpenSSH public key.",
    icon: "vpn_key",
    category: "security",
    subject: "Your keys",
    tags: ["rsa key generator", "rsa 2048", "rsa 4096", "pem", "pkcs8", "pkcs1", "begin rsa private key"],
    related: ["key-pair-generator", "ssh-key-generator", "jwt-generator", "encrypt-file"],
    faqs: [
      { q: "Which key size?", a: "2048 bits is the minimum accepted today and fine for most uses until about 2030. Choose 3072 or 4096 for keys that must stay safe for longer; they're slower to generate and use." },
      { q: "PKCS#8 or PKCS#1?", a: "PKCS#8 (BEGIN PRIVATE KEY) is the modern standard and works with nearly everything. Use PKCS#1 (BEGIN RSA PRIVATE KEY) only when a tool asks for it, such as some older OpenSSL-based setups." },
      { q: "Why does 4096 take a few seconds?", a: "Generating an RSA key means finding two large random primes, and larger keys need much bigger primes. Everything runs on your device, so speed depends on it." },
    ],
  },
  {
    slug: "ssh-key-generator",
    title: "SSH Key Generator",
    desc: "id_ed25519 and id_rsa key pairs ready for ~/.ssh and GitHub.",
    heroDesc:
      "Generate an SSH key pair in your browser when you can't run ssh-keygen: an Ed25519 key (or RSA 4096 for older servers) in OpenSSH format, with the public key line to paste into GitHub, GitLab or a server's authorized_keys, and the steps to install it.",
    icon: "terminal",
    category: "security",
    subject: "Your keys",
    tags: ["ssh key generator", "ssh-keygen online", "id_ed25519", "id_rsa", "github ssh key", "authorized_keys"],
    related: ["key-pair-generator", "rsa-key-generator", "git-commands", "chmod-calculator"],
    faqs: [
      { q: "Is it safe to make an SSH key in a browser?", a: "The key is created with your browser's cryptography and never leaves this page. ssh-keygen on your own computer is still the gold standard; use this when that isn't available." },
      { q: "How do I add a passphrase?", a: "After saving the key, run ssh-keygen -p -f ~/.ssh/id_ed25519 and choose a passphrase. The key itself stays the same." },
      { q: "Why does SSH say the permissions are too open?", a: "SSH refuses private keys other users can read. Run chmod 600 ~/.ssh/id_ed25519 to fix it." },
    ],
  },
  {
    slug: "exif-viewer",
    title: "EXIF Viewer",
    desc: "See exactly what your photos reveal: camera, settings, date and location.",
    heroDesc:
      "Open a photo to see the hidden information stored inside it: the camera and lens, shutter speed, aperture and ISO, the exact date and time, and, if the phone recorded it, the GPS location where it was taken. Every tag is listed, and one click takes you to removing it all.",
    icon: "photo_camera",
    category: "security",
    subject: "Your photo",
    tags: ["exif viewer", "photo metadata", "gps location photo", "camera settings", "image metadata", "exif data"],
    related: ["exif-stripper", "image-compressor", "hash-generator", "text-redactor"],
    faqs: [
      { q: "Can a photo really show where I live?", a: "Yes. Phones usually save the GPS position in every photo, accurate to a few metres. Many sites remove it when you upload, but email, chat apps sending “original quality” and file transfers often don't." },
      { q: "Which files does it read?", a: "JPEG, HEIC, TIFF, PNG and WebP. Screenshots and images saved from social media usually have little or no metadata left." },
      { q: "How do I remove the metadata?", a: "Use the EXIF Remover: it strips location, camera details and dates, and keeps the picture itself unchanged." },
    ],
  },
];
