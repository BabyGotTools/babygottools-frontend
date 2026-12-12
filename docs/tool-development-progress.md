# Tool development progress

Source of truth for what is built. The full tool list, with JellyKit descriptions, is in
[tool-inventory.md](tool-inventory.md). Resume instructions are in [CONTINUATION.md](CONTINUATION.md);
the live checkpoint is [heartbeat.md](heartbeat.md).

Baseline before this work: commit `3db24b7` on `dev` (78 tools, 194 passing unit tests).

## Scope

| | Count |
|---|---:|
| JellyKit tools (sitemap, English) | 549 |
| Covered by an existing tool here | 84 |
| Partially covered | 8 |
| Missing at start | 457 |

## Category execution plan (Phase 2)

Order chosen by: runs fully in the browser → fewest new dependencies → shares code with
the previous category → simplest to test. Nothing is skipped permanently; tools that need
heavy engines are marked DEFERRED inside their category with the reason and revisited in
the final phase.

| # | Category | Missing | Why this position | Shared building blocks | Status |
|---|---|---:|---|---|---|
| 1 | Text | 37 (+1 partial) | Pure string functions, no dependencies, trivial to unit-test | text-in/text-out workspace | COMPLETE (37 of 38; LaTeX deferred) |
| 2 | Utilities | 78 | Pure math and dates; reuses the same form-driven workspace | calculator workspace | IN PROGRESS |
| 3 | Developer | 69 | Mostly string transforms (encoders, converters, generators) | text workspace + calculator workspace | PENDING |
| 4 | Data | 19 | CSV/JSON; `papaparse` already installed | text workspace, table view | PENDING |
| 5 | Security | 13 | Web Crypto API, built into browsers | text workspace, file input | PENDING |
| 6 | Design | 33 | CSS generators with live preview; no dependencies | preview workspace | COMPLETE (29 built, 4 folded in) |
| 7 | Business | 23 | Calculators + printable documents (`pdf-lib` installed) | calculator workspace, document builder | COMPLETE (21 built, 2 folded in) |
| 8 | Social | 17 | Canvas image templates and text formatters | canvas workspace | COMPLETE (16 built, 1 folded in) |
| 9 | Files | 12 | File API + `fflate` (installed) | file input workspace | COMPLETE (9 built, 3 folded in) |
| 10 | Images | 77 | Canvas processing; some need large models (background removal) | canvas workspace, file input | COMPLETE (64 built, 15 folded in) |
| 11 | PDF | 39 | `pdf-lib` / `pdfjs-dist` installed; editors and redaction are complex | existing PDF shell | COMPLETE (34 built, 5 folded in) |
| 12 | Media | 40 | Web Audio and MediaRecorder; video re-encoding needs ffmpeg.wasm (~30 MB) | file input, audio graph | PENDING |

## Category status

### 1. Text — COMPLETE

Per-tool cycle: RESEARCH → ANALYZE → PLAN → IMPLEMENT → TEST → FIX → VERIFY → DOCUMENT.

| Tool | Slug | Stage | Tests | Notes |
|---|---|---|---|---|
| Kit layer (prerequisite) | — | COMPLETE | registry + spec consistency tests | `defineKitTool`, `KitWorkspace`, `TextToolWorkspace`, `scripts/qa/click-test.mjs` |
| Remove Empty Lines | `remove-empty-lines` | COMPLETE | 5 unit + page load + click test | whitespace-only option, collapse option, CRLF |
| Trim Whitespace | `trim-whitespace` | COMPLETE | 3 unit + page + click | both / start / end; NBSP and tabs |
| Remove Extra Spaces | `remove-extra-spaces` | COMPLETE | 5 unit + page + click | never merges lines; tabs optional; NBSP runs |
| Reverse Lines | `reverse-lines` | COMPLETE | 4 unit + page + click | lines / words / characters (code-point safe); trailing newline kept |
| Shuffle Lines | `shuffle-lines` | COMPLETE | 5 unit + page + click | Fisher–Yates with crypto RNG (no modulo bias); New button |
| Sort Lines | `sort-lines` | COMPLETE | 6 unit + page + click | alpha / natural / length; FIX: descending sort now keeps first duplicate (stable) |
| Line Numbers | `line-numbers` | COMPLETE | 5 unit + page + click | add (start, format, pad, skip blanks) / remove (6 formats); blank start → 1 |
| Extract Emails | `extract-emails` | COMPLETE | 5 unit + page + click | shared `extractMatches` engine; trailing punctuation trimmed; case-insensitive dedupe |
| Extract URLs | `extract-urls` | COMPLETE | 4 unit + page + click | http/https/ftp/www; balanced-bracket trimming; domains-only mode |
| Extract Hashtags | `extract-hashtags` | COMPLETE | 4 unit + page + click | any script; skips #42 and URL fragments; optional case merge |
| Extract Mentions | `extract-mentions` | COMPLETE | 3 unit + page + click | skips emails and trailing dots |
| Extract Numbers | `extract-numbers` | COMPLETE | 6 unit + page + click | thousands separators, decimals, standalone negatives; sum/avg/min/max; FIX: "12B" no longer yields "1" |
| Extract Phone Numbers | `extract-phone-numbers` | COMPLETE | 4 unit + page + click | 7–15 digits (E.164), dates and long IDs excluded; dedupe by digits; normalize option |
| Slug Generator | `slug-generator` | COMPLETE | 5 unit + page + click | accents stripped (ß→ss, ø→o), stop words, word-boundary max length, per line |
| path/case Converter | `path-case` | COMPLETE | 3 unit + page + click | camelCase/acronym splitting; FIX: "v2" kept whole (was "v/2") |
| Bold Text Generator | `bold-text-generator` | COMPLETE | 6 unit (style engine) + page + click | shared `unicodeStyles.ts`: 30 styles, letterlike holes mapped (ℬ, ℎ, ℂ…), all 52 letters verified per style |
| Italic Text Generator | `italic-text-generator` | COMPLETE | 1 unit + page + click | serif/sans/bold italic; ℎ hole |
| Cursive Text Generator | `cursive-text-generator` | COMPLETE | 1 unit + page + click | script + bold script |
| Bubble Text | `bubble-text` | COMPLETE | 1 unit + page + click | 5 variants; filled/squared are capitals-only (Unicode limit, stated in FAQ) |
| Small Caps Text | `small-caps-text` | COMPLETE | 1 unit + page + click | s/x have no small-cap form (stated in FAQ) |
| Strikethrough Text | `strikethrough-text` | COMPLETE | 1 unit + page + click | strike, short strike, slash, underline, double underline, overline |
| Upside Down Text | `upside-down-text` | COMPLETE | 1 unit + page + click | flip + reverse; round-trips through Fancy to Plain |
| Fancy Text Generator | `fancy-text-generator` | COMPLETE | 1 unit + page + click (36 buttons) + screenshot | new workspace feature: per-item copy list (`TextResult.items`), "Copy all" |
| Fancy Text to Plain Text | `fancy-to-plain-text` | COMPLETE | 1 unit + page + click | NFKC + mark stripping + small caps/superscript/upside-down maps; FIX: other generators' ꜱ/ꟳ small caps; removed a meaningless stat |
| Duplicate Word Finder | `duplicate-word-finder` | COMPLETE | 4 unit + page + click | back-to-back doubles across lines with line numbers; overused words (filler skipped); auto-fix mode |
| Repeated Phrase Finder | `repeated-phrase-finder` | COMPLETE | 3 unit + page + click | n-grams 2–6; filler-only phrases skipped; covered sub-phrases hidden |
| Find & Replace | `find-replace` | COMPLETE | 6 unit + page + click | literal plain mode (no $ expansion), regex groups, whole word, case; invalid regex → error note |
| Strip HTML Tags | `strip-html-tags` | COMPLETE | 4 unit + page + click | scripts/styles/comments removed, block tags → breaks, entities decoded; FIX: list items no longer double-spaced |
| Smart Quotes to Straight | `smart-quotes` | COMPLETE | 3 unit + page + click | quotes, primes, low-9 quotes; optional dashes, ellipsis, NBSP, guillemets |

| Whitespace Visualizer | `whitespace-visualizer` | COMPLETE | 3 unit + page + click | 14 invisible kinds shown and counted; clean mode keeps tabs/line breaks |
| Text Cleaner | `text-cleaner` | COMPLETE | 3 unit + page + click | composes tested engines in a safe order (normalize → whitespace → dedupe → sort → blanks) |
| HTML to Markdown | `html-to-markdown` | COMPLETE | 3 unit + page + click + tsc | new deps `turndown`, `turndown-plugin-gfm` (+ local type declaration); scripts/forms/embeds removed |
| Markdown to HTML | `markdown-to-html` | COMPLETE (was PARTIAL) | 4 unit + page + click + tsc | `marked` GFM; raw HTML escaped, javascript:/data: URLs neutralised (XSS cases tested) |

| Markdown TOC Generator | `markdown-toc` | COMPLETE | 4 unit + page + click | GitHub anchor rules, -1/-2 duplicate suffixes, fenced code skipped, depth range, bullets/numbered |
| Markdown Link Extractor | `markdown-link-extractor` | COMPLETE | 2 unit + page + click | inline links, images, reference defs, autolinks; code masked; list/URLs/CSV/table output |
| Kit: async tool support | — | COMPLETE | tsc + 126 unit; page regression re-check pending | `TextToolSpec.run` may return a Promise; workspace shows "Working…", drops stale results |

| Markdown Formatter | `markdown-formatter` | COMPLETE | 3 unit + page + click + screenshot | Prettier (async, lazy-loaded) + setext→ATX pre-pass; FIX: FAQ corrected (separate lists keep distinct markers) |
| Markdown Diff | `markdown-diff` | COMPLETE | 3 unit + page + click | `diff` lines; format-both option; context mode; ```diff block; FIX: unchanged last line no longer reported as changed |
| LaTeX Editor | `latex-editor` | DEFERRED | — | see Deferred tools |

### 2. Utilities — COMPLETE

New shared pieces: `FormWorkspace` (fields → live results, primary value, copy buttons, table, SVG, download, Swap, New, live tick), `ComponentToolSpec` for custom UIs, `features/kit/utilities/{engines,specs,components}.ts`, `data/kit/utilities.ts` appended to `utilityTools`.

| Tool | Slug | Stage | Tests | Notes |
|---|---|---|---|---|
| Length Converter | `length-converter` | COMPLETE | engine (exact factors, round-trip every unit) + 2 + page + screenshot | shared `UNITS`/`convertUnit`; Swap button; FIX: labels use symbols (no bad plurals) |
| Weight Converter | `weight-converter` | COMPLETE | 1 + page + click | |
| Temperature Converter | `temperature-converter` | COMPLETE | 1 + page + click | offsets; below-absolute-zero error |
| Speed Converter | `speed-converter` | COMPLETE | 1 + page + click | Mach at sea level 15 °C (stated) |
| Area Converter | `area-converter` | COMPLETE | 1 + page + click | |
| Volume Converter | `volume-converter` | COMPLETE | 1 + page + click | US and UK units separate |
| Bytes Converter | `bytes-converter` | COMPLETE | 1 + page + click | KB vs KiB kept distinct |
| Unit Converter | `unit-converter` | COMPLETE | 1 + page + click + tsc | all 69 units; refuses cross-kind conversions with a clear message |

| Percentage Calculator | `percentage-calculator` | COMPLETE | 3 + page | 6 question types; divide-by-zero flagged |
| Percentage Change | `percentage-change` | COMPLETE | 2 + page | difference, ratio, multiplier; zero start handled |
| Average Calculator | `average-calculator` | COMPLETE | 3 + page | mean/median/mode/range/std dev/geometric; invalid items reported |
| Weighted Average | `weighted-average` | COMPLETE | 2 + page | any weight scale; share table; bad lines reported |
| GCD & LCM Calculator | `gcd-lcm` | COMPLETE | 3 + page | BigInt, any size; coprime note |
| Prime Number Checker | `prime-checker` | COMPLETE | 4 + page | deterministic Miller–Rabin (< 3.3×10²⁴); factorization with bounded work |
| Factorial Calculator | `factorial-calculator` | COMPLETE | 2 + page | exact BigInt up to 10,000!; digits, trailing zeros, download |
| Exponent & Root Calculator | `exponent-calculator` | COMPLETE | 2 + page | exact big powers; odd roots of negatives |
| Logarithm Calculator | `logarithm-calculator` | COMPLETE | 2 + page | any base, ln/log10/log2; domain errors; FIX: test expectations matched 10-decimal formatting |
| Modulo Calculator | `modulo-calculator` | COMPLETE | 2 + page | floored mod vs truncated remainder explained |
| Fraction Calculator | `fraction-calculator` | COMPLETE | 2 + page | exact BigInt fractions; mixed numbers and decimals in/out |
| Quadratic Equation Solver | `quadratic-solver` | COMPLETE | 3 + page | real/double/complex/linear; numerically stable; vertex |

| Proportion Calculator | `proportion-calculator` | COMPLETE | 1 + page | rule of three with check |
| Ratio Calculator | `ratio-calculator` | COMPLETE | 2 + page | decimals simplified exactly; split a total; scale |
| Number Base Converter | `number-base-converter` | COMPLETE | 3 + page | BigInt bases 2–36; prefixes; invalid-digit errors |
| Roman Numeral Converter | `roman-numerals` | COMPLETE | 3 + page | strict standard form; suggests correct numeral |
| Number to Words | `number-to-words` | COMPLETE | 3 + page | US/UK "and"; decimals; up to decillions; capitalization |
| Amount in Words | `amount-in-words` | COMPLETE | 2 + page | 6 currencies; Indian lakh/crore; exact rounding |
| Add / Subtract Days | `add-days` | COMPLETE | 4 + page | UTC calendar maths; month-end clamping; FIX: diffYMD (Jan 31 → Mar 1) |
| Age Calculator | `age-calculator` | COMPLETE | 2 + page | Feb 29 birthdays; next birthday; weekday born |
| Date Difference | `date-difference` | COMPLETE | 2 + page | inclusive option; Y/M/D; business days |
| Working Days Calculator | `working-days` | COMPLETE | 1 + page | weekend patterns; holiday list (test expectation corrected) |
| Week Number | `week-number` | COMPLETE | 2 + page | ISO 8601 incl. year boundaries; 53-week years |
| ISO 8601 Formatter | `iso-8601-formatter` | COMPLETE | 3 + page | shared tz helpers (offsets from Intl, DST-refined); RFC 2822, week/ordinal dates |
| Relative Time | `relative-time` | COMPLETE | 3 + page | live tick; 8 languages; injectable clock in tests |
| Duration Calculator | `duration-calculator` | COMPLETE | 3 + page | 7 input formats; ISO 8601 durations (test expectation corrected) |
| Time Calculator | `time-calculator` | COMPLETE | 1 + page | duration and clock time with day shift |
| Time Zone Converter | `timezone-converter` | COMPLETE | 1 + page | DST for the exact date; world table |
| Unix Timestamp | `unix-timestamp` | COMPLETE | 1 + page | live now; s/ms auto-detect |

| Compound Interest Calculator | `compound-interest` | COMPLETE | 4 + page | shared finance engine; textbook values verified (yearly/monthly/continuous) |
| Simple Interest Calculator | `simple-interest` | COMPLETE | 1 + page | years/months/days |
| EMI Calculator | `emi-calculator` | COMPLETE | 1 + page | ₹20,758.36 for ₹10L @9% 5y (verified); yearly table |
| Loan Calculator | `loan-calculator` | COMPLETE | 1 + page | full schedule, extra payments, CSV download |
| Mortgage Calculator | `mortgage-calculator` | COMPLETE | 1 + page | P&I + tax + insurance + HOA; PMI note |
| SIP Calculator | `sip-calculator` | COMPLETE | 1 + page | annuity-due formula (fund-house standard); step-up |
| Savings Goal Calculator | `savings-goal` | COMPLETE | 1 + page | time-to-goal and monthly-needed modes |
| CAGR Calculator | `cagr-calculator` | COMPLETE | 1 + page | |
| Inflation Calculator | `inflation-calculator` | COMPLETE | 1 + page | future cost and purchasing power |
| Rule of 72 | `rule-of-72` | COMPLETE | 1 + page | estimate vs exact (test expectation corrected) |

| BMI Calculator | `bmi-calculator` | COMPLETE | 2 + page | WHO bands, healthy range, metric/imperial; not-a-diagnosis note |
| Calorie Calculator (TDEE) | `calorie-calculator` | COMPLETE | 1 + page | Mifflin–St Jeor; safe minimums |
| Discount Calculator | `discount-calculator` | COMPLETE | 1 + page | stacked discounts (25% + 10% = 32.5%) |
| Tip Calculator | `tip-calculator` | COMPLETE | 1 + page | split, round-up |
| Split Bill Calculator | `split-bill` | COMPLETE | 1 + page | cent-exact split; leftover cents assigned |
| VAT / GST / Sales Tax | `vat-calculator` | COMPLETE | 1 + page | add and correctly remove tax |
| Unit Price Comparison | `unit-price` | COMPLETE | 2 + page | ranked; bad lines reported |
| Fuel Cost Calculator | `fuel-cost-calculator` | COMPLETE | 1 + page | L/100km, km/L, US/UK MPG; litre/gallon prices |
| Electricity Cost Calculator | `electricity-cost-calculator` | COMPLETE | 1 + page | day/month/year |
| Running Pace Calculator | `pace-calculator` | COMPLETE | 1 + page | Riegel predictions (test expectation corrected, verified independently) |
| Aspect Ratio Calculator | `aspect-ratio` | COMPLETE | 1 + page | named ratios; scale either side |
| DPI & Print Size | `dpi-calculator` | COMPLETE | 1 + page | both directions |
| Resolution Calculator | `resolution-calculator` | COMPLETE | 1 + page | MP, ratio, PPI, dot pitch |

| Dice Roller & Coin Flip | `dice-roller` | COMPLETE | 3 + page | crypto RNG (unbiased); dice notation; all faces reachable |
| Random Number Generator | `random-number` | COMPLETE | 2 + page | unique/sorted/decimals; big ranges |
| Random Picker | `random-picker` | COMPLETE | 1 + page | winners without repeats, shuffle, even teams |
| Random Name Generator | `random-name` | COMPLETE | 2 + page | names, usernames, example.com test emails |
| Random Color Generator | `random-color` | COMPLETE | 3 + page | pastel/vivid/dark bands; SVG swatches |
| World Clock | `world-clock` | COMPLETE | 1 + page | live; custom zones validated |
| Countdown | `countdown-timer` | COMPLETE | 1 + page | live; counts up after the date |
| Stopwatch | `stopwatch` | COMPLETE | engine + spec + page ×2 + screenshot (Pomodoro) | first custom component; performance.now timing; laps CSV; keyboard shortcuts. QA FIX: click test now recognises `role=timer` workspaces |
| Countdown Timer | `timer` | COMPLETE | spec + page | Web Audio alarm; tab title |
| Pomodoro Timer | `pomodoro-timer` | COMPLETE | engine (phase cycle) + page | auto phases; editable lengths |
| Barcode Generator (Code 128) | `barcode-generator` | COMPLETE | encoder vs known Code 128 patterns, check symbol + page | SVG download |
| EAN-13 Barcode | `ean-barcode` | COMPLETE | GS1 check digit, L/G/R parity table + page | 12 or 13 digits; wrong check digit flagged |
| UPC-A Barcode | `upc-barcode` | COMPLETE | check digit, module count + page | |
| Wi-Fi QR Code | `wifi-qr` | COMPLETE | payload escaping; QR decoded back with jsQR + page | WPA/WEP/open, hidden network |
| vCard QR Code | `vcard-qr` | COMPLETE | vCard 3.0 payload; QR decoded back with jsQR + page | |
| QR Code Scanner | `qr-scanner` | COMPLETE | content parser (URL, Wi-Fi, vCard, text) + page | file, paste, camera (jsQR) |
| Scientific Calculator | `scientific-calculator` | COMPLETE | own expression parser (precedence, deg/rad, factorial) + page | no eval() |
| Scientific Calculator Pro | `scientific-calculator-pro` | COMPLETE | memory, nCr/nPr, history + page + screenshot | |

### 3. Developer — COMPLETE

72 items from the inventory (69 missing, 3 partial). Built on the kit layer as `kit: "developer"`,
appended to `devTools` in `data/devTools.ts`; each definition sets its hub filter category.

Overlaps to resolve when reached (upgrade instead of duplicating where the existing tool covers it):
`timestamp-converter` vs Utilities `unix-timestamp`; `html-playground` vs `html-viewer`;
`mock-json` / `mock-data-generator` vs `api-mock-generator`.

Families, in build order:

| # | Family | Tools |
|---|---|---|
| A | Byte and character encoders | hex-encoder, hex-decoder, base32-encoder, binary-converter, octal-converter, ascii-converter, code-point-converter, unicode-converter, html-entities, html-decode, json-escape, json-unescape, regex-escape, rot13, morse-code |
| B | JSON, SQL and markup transforms | json-flatten, json-unflatten, json-sort-keys, json-to-typescript, json-path, json-to-sql, csv-to-sql, sql-insert-generator, sql-in-clause, sql-minifier, html-minifier, xml-formatter, xml-validator |
| C | Regex | regex-match-extractor, regex-splitter, regex-library |
| D | URLs and web references | url-parser, url-cleaner, utm-cleaner, utm-builder, query-string-builder, github-url-parser, user-agent, mime-lookup, http-status, http-headers-reference |
| E | Networking | subnet-calculator, cidr-splitter, ip-range-to-cidr, ip-converter, ipv6-calculator, chmod-calculator |
| F | Request code | curl-generator, curl-converter, fetch-generator, axios-generator, httpie-generator, http-client |
| G | Git | conventional-commit, git-branch-name, git-commands, gitignore-generator |
| H | Versions and time | semver-parser, semver-calculator, timestamp-converter |
| I | Hashes and tokens | hash-generator, jwt-generator |
| J | Mock data | mock-csv, mock-json, mock-data-generator |
| K | Browser | browser-info, keyboard-tester, ascii-table |
| L | Playgrounds | css-playground, javascript-playground, html-playground, code-to-image |

| Tool | Slug | Status | Tests | Notes |
|---|---|---|---|---|
| Hex Encoder | `hex-encoder` | COMPLETE | UTF-8 bytes, separators, prefixes + page | |
| Hex Decoder | `hex-decoder` | COMPLETE | 0x, \\x, %, colons, unseparated, invalid UTF-8 + page | |
| Base32 Encode / Decode | `base32-encoder` | COMPLETE | RFC 4648 vectors incl. Base32hex + page | |
| Text ⇄ Binary | `binary-converter` | COMPLETE | both directions, unseparated runs + page | test fixed: 7-digit group is a valid byte |
| Text ⇄ Octal | `octal-converter` | COMPLETE | both directions, C escapes, >377 rejected + page | |
| Text ⇄ ASCII Codes | `ascii-converter` | COMPLETE | both directions, non-ASCII note + page | |
| Text ⇄ Unicode Code Points | `code-point-converter` | COMPLETE | 6 notations each way, surrogate pairs + page | |
| Unicode Escape Converter | `unicode-converter` | COMPLETE | JS/ES6/Python/CSS/HTML escapes, mixed-text unescape + page | CSS escapes only read when chosen (Windows paths) |
| HTML Encoder | `html-entities` | COMPLETE | five specials, named/numeric non-ASCII + page | full HTML 4 table (252 names), case-sensitive |
| HTML Decoder | `html-decode` | COMPLETE | named, numeric, Windows-1252 128–159, unknown names reported, round-trip + page | |
| JSON Escape | `json-escape` | COMPLETE | JSON.parse round-trip, ASCII-only mode + page | |
| JSON Unescape | `json-unescape` | COMPLETE | with/without quotes, bad escapes explained + page | |
| Regex Escape | `regex-escape` | COMPLETE | self-match via RegExp, grep BRE, any-line alternation + page | |
| ROT13 | `rot13` | COMPLETE | ROT13/5/18/47, Caesar ± shift, round-trips + page | |
| Morse Code Translator | `morse-code` | COMPLETE | ITU table, look-alike dots/dashes, auto direction + page | no audio playback (text workspace) |

**Family A complete (15/15).**
| JSON Flatten | `json-flatten` | COMPLETE | dots/brackets, empty containers kept, `__proto__` safe + page | |
| JSON Unflatten | `json-unflatten` | COMPLETE | round-trips flatten, clash errors, key = value lines + page | |
| JSON Sort Keys | `json-sort-keys` | COMPLETE | deep sort, natural order, optional array sort, indent + page | |
| JSON to TypeScript | `json-to-typescript` | COMPLETE | nested interfaces, optional fields, unions, shared shapes, root arrays + page | fixed: root came out as Root2 |
| JSONPath Tester | `json-path` | COMPLETE | RFC 9535 selectors + filters on the bookstore example, paths, errors + page | own parser, no eval |
| JSON to SQL INSERT | `json-to-sql` | COMPLETE | dialect quoting/literals, types, batching, upserts, transactions + page | shared INSERT engine |
| CSV to SQL INSERT | `csv-to-sql` | COMPLETE | quoted fields, TSV, duplicate headers, typed cells + page | papaparse |
| SQL INSERT Generator | `sql-insert-generator` | COMPLETE | form, typed row splitter, upsert per dialect + page + screenshot | new shared `code` result block in FormWorkspace |
| SQL IN Clause Generator | `sql-in-clause` | COMPLETE | auto quoting, dedupe, chunked OR groups + page | |
| SQL Minifier | `sql-minifier` | COMPLETE | strings/$$/quoted names untouched, hints kept + page | fixed: double spaces inside strings were collapsed |
| HTML Minifier | `html-minifier` | COMPLETE | pre/textarea/script/style kept, conditional comments, boolean attrs + page | |
| XML Formatter | `xml-formatter` | COMPLETE | pretty/minify, CDATA, 11 well-formedness errors with line/column + page | own tokenizer |
| XML Validator | `xml-validator` | COMPLETE | summary, caret report + page | sample is valid (page shouldn't open on an error) |

**Family B complete (13/13).**
| Regex Match Extractor | `regex-match-extractor` | COMPLETE | literals, group/all/named output, limits, errors + page | |
| Regex Splitter | `regex-splitter` | COMPLETE | String.split parity incl. groups and empty matches + page | |
| Regex Patterns | `regex-library` | COMPLETE | 28 patterns × match/non-match examples + page + screenshot | component `RegexLibrary` with live tester |

**Family C complete (3/3).**
| URL Parser | `url-parser` | COMPLETE | scheme-less input, decoded parts, default ports + page | |
| URL Cleaner | `url-cleaner` | COMPLETE | raw query filtering, site-specific tags, redirect unwrap, Amazon /dp/ + page | |
| UTM Cleaner | `utm-cleaner` | COMPLETE | links inside prose, trailing punctuation kept + page | |
| UTM Link Builder | `utm-builder` | COMPLETE | replace existing utm_, fragment last, normalising + page | form with code result |
| Query String Builder | `query-string-builder` | COMPLETE | build/parse round-trip, flags, + vs %20 + page | |
| GitHub URL Parser | `github-url-parser` | COMPLETE | web/raw/SSH/archive/PR/release links, raw/CDN/ZIP/API links + page | |
| User-Agent Inspector | `user-agent` | COMPLETE | desktop/phone/tablet browsers, Android models, bots, HTTP clients + page | frozen-UA note |
| MIME Type Lookup | `mime-lookup` | COMPLETE | ext/filename/MIME/wildcard lookups, valid type syntax + page | ~120 types |
| HTTP Status Codes | `http-status` | COMPLETE | 62 codes unique, sorted, grouped + page + screenshot | shared `ReferenceList` component |
| HTTP Headers Reference | `http-headers-reference` | COMPLETE | 48 headers unique, examples well-formed + page + phone screenshot | |

**Family D complete (10/10).**
| Subnet / CIDR Calculator | `subnet-calculator` | COMPLETE | strict parsing, masks, /0 /31 /32, scopes, binary split + page | |
| Subnet Splitter | `cidr-splitter` | COMPLETE | equal splits, power-of-two rounding, limits, CSV + page | |
| IP Range to CIDR | `ip-range-to-cidr` | COMPLETE | minimal aligned blocks, full range, CIDR → range + page | fixed: missing import |
| IP Address Converter | `ip-converter` | COMPLETE | 7 input forms, 11 output forms + page | fixed: dotted binary read as decimal |
| IPv6 Calculator | `ipv6-calculator` | COMPLETE | RFC 5952 compression, zones, embedded IPv4, scopes, /64 counts, ip6.arpa + page | BigInt |
| chmod Calculator | `chmod-calculator` | COMPLETE | octal ⇄ symbolic incl. special bits, chmod args, descriptions + page + phone screenshot | fixed: umask now shown for files (666) and folders (777) |

**Family E complete (6/6).**
| cURL Generator | `curl-generator` | COMPLETE | shell quoting, -X rules, -I, forms, multipart, basic auth + page | shared request form and model |
| fetch() Code Generator | `fetch-generator` | COMPLETE | exact output, FormData, .then style, generated code parses + page | |
| Axios Code Generator | `axios-generator` | COMPLETE | config object, auth option, generated code parses + page | |
| HTTPie Command Generator | `httpie-generator` | COMPLETE | = vs :=, --raw for nested JSON, --form, -a + page | |
| cURL Converter | `curl-converter` | COMPLETE | shell tokenizer ($'…', continuations, combined flags), 20+ curl options, 6 targets + page | Python/Go/PHP writers |
| HTTP Client | `http-client` | COMPLETE | page + Send clicked in browser test | component; real request from the browser; privacy answer overridden (new `privacy` field on kit defs) |

**Family F complete (6/6).**
| Conventional Commit Builder | `conventional-commit` | COMPLETE | header/scope/!, wrap at 72, footers, warnings, git command quoting + page | fixed: "Closes #12" footer detection |
| Git Branch Name Generator | `git-branch-name` | COMPLETE | ticket, accents, apostrophes, word-boundary cut, git-invalid chars + page | |
| Git Command Reference | `git-commands` | COMPLETE | 42 unique commands in 8 groups + page | ReferenceList shows titles when key = example |
| Gitignore Generator | `gitignore-generator` | COMPLETE | 26 templates, cross-template dedupe, custom lines + page | component |

**Family G complete (4/4).**
| SemVer Parser | `semver-parser` | COMPLETE | spec grammar, leading-v/zero errors, spec precedence order + page | |
| SemVer Calculator | `semver-calculator` | COMPLETE | npm bump rules (7 kinds), 27 npm range cases incl. pre-release rule + page | |
| Timestamp Converter | `timestamp-converter` | COMPLETE | s/ms/µs/ns, ISO with/without offset, DST zones, RFC 2822, 9 output formats + page | fixed: duplicate row key in UTC; distinct from Utilities `unix-timestamp` (live clock) |
| Hash Generator | `hash-generator` | COMPLETE | MD5 (RFC 1321) + SHA/HMAC vectors (RFC 2104/4231), checksum compare + page + screenshot | own MD5; text or file |
| JWT Generator / Signer | `jwt-generator` | COMPLETE | jwt.io HS256 vector, sign+verify for all 10 asymmetric algs, key errors + page + screenshot | WebCrypto, key pairs generated in browser |

**Families H and I complete (5/5).**
| Mock CSV Generator | `mock-csv` | COMPLETE | seeded determinism, safe emails/phones/IPs, all 35 field types, CSV quoting + page | shared fake-data engine |
| Mock JSON Generator | `mock-json` | COMPLETE | typed placeholders, interpolation, repeat arrays, unknown-type help + page | |
| Mock Data Generator | `mock-data-generator` | COMPLETE | 6 datasets × 5 formats (JSON/NDJSON/CSV/SQL/TS), seed repeatability + page | upgrades the partial `api-mock-generator` coverage without duplicating it (that one makes API response scenarios) |

**Family J complete (3/3).**
| ASCII Table | `ascii-table` | COMPLETE | 128 rows, codes, names, escapes, HTML entities + page | component with search |
| Keyboard Inspector | `keyboard-tester` | COMPLETE | combo naming (Win/Mac), shortcut meanings + page | QA: workspace readiness now uses a `data-tool-ready` marker (no input on this page) |
| Browser Info | `browser-info` | COMPLETE | page + screenshot | component, report copy |

**Family K complete (3/3).**
| HTML / CSS / JS Playground | `html-playground` | COMPLETE | doc builder (CSP, escaping), console shim + page + browser probe (console forwarding, sandbox attr) | upgrades partial `html-viewer` coverage; JS runs on Run only; fixed: console cleared by a no-op refresh |
| CSS Playground | `css-playground` | COMPLETE | page + browser probe (examples load into preview) | 5 examples, width presets |
| JavaScript Playground | `javascript-playground` | COMPLETE | worker source, line mapping + page + browser probe (runs, blocks fetch, maps lines, stops endless loop at 5 s) | Web Worker; fixed: wrapper frames hidden from stacks |
| Code to Image | `code-to-image` | COMPLETE | theme CSS scoping + page + browser probe (highlighting) | highlight.js (20 explicit languages), html2canvas PNG/clipboard; fixed: unscoped theme selectors |

**Family L complete (4/4). All 72 Developer items built.** Browser probe: `scripts/qa/probe-playgrounds.mjs`.

### 4. Data — COMPLETE

20 items (19 missing + JSON Viewer partial). Built as `kit: "data"` with its own engine/spec chunk,
appended to `devTools` with the new hub filter "Data & CSV" (no new header item). Statistics tools
go beyond the Utilities Average Calculator (quartiles, outliers, skewness, working shown, percentile methods).

| # | Family | Tools |
|---|---|---|
| A | CSV transforms | csv-delimiter-converter, csv-to-tsv, tsv-to-csv, csv-formatter, csv-validator, csv-duplicates, csv-merge-columns, csv-split-column, csv-cleaner, csv-missing |
| B | Statistics and schema | statistics-calculator, standard-deviation, percentile-calculator, json-schema |
| C | Interactive | csv-analyzer, csv-sort-filter, csv-chart, json-viewer, json-studio, csv-studio |

| Tool | Slug | Status | Tests | Notes |
|---|---|---|---|---|
| CSV Delimiter Converter | `csv-delimiter-converter` | COMPLETE | CSV core (quotes, embedded breaks, BOM, detection, quoting modes) + page | fixed: own delimiter detection (papaparse guessed wrong on short input) |
| CSV to TSV | `csv-to-tsv` | COMPLETE | flatten vs quote + page | |
| TSV to CSV | `tsv-to-csv` | COMPLETE | literal quotes, optional quoted TSV + page | |
| CSV Formatter | `csv-formatter` | COMPLETE | trim/empty/pad changes, CRLF, aligned view + page | |
| CSV Validator | `csv-validator` | COMPLETE | empty/duplicate headers, ragged rows, unclosed quotes, BOM, mixed EOL + page | |
| Duplicate Row Finder | `csv-duplicates` | COMPLETE | whole row / chosen columns, case and spaces, groups + page | |
| Column Merger | `csv-merge-columns` | COMPLETE | in place or appended, blanks skipped + page | |
| Column Splitter | `csv-split-column` | COMPLETE | max parts, names, padding, keep original + page | |
| CSV Cleaner | `csv-cleaner` | COMPLETE | 9 steps with change summary + page | test fixed: expected count |
| Missing Value Analyzer | `csv-missing` | COMPLETE | per-column counts, placeholder tokens, complete rows + page | |

**Family A complete (10/10).**
| Statistics Calculator | `statistics-calculator` | COMPLETE | Tukey outliers, sample skew/kurtosis, t-based 95% CI, box plot SVG + page + screenshot | fixed: shorter number display, outliers labelled |
| Standard Deviation Calculator | `standard-deviation` | COMPLETE | sample vs population, working table and steps + page | |
| Percentile Calculator | `percentile-calculator` | COMPLETE | Excel INC/EXC + nearest rank vs known values, percentile rank + page | |
| JSON Schema Generator | `json-schema` | COMPLETE | types, formats, merge of examples, required, anyOf, drafts + page | |

**Family B complete (4/4).**
| CSV Analyzer | `csv-analyzer` | COMPLETE | type detection, profiles, histograms + page | component |
| Sort & Filter Data | `csv-sort-filter` | COMPLETE | natural/numeric sort with empties last, 8 filter conditions, search + page | |
| CSV Charts | `csv-chart` | COMPLETE | bar/line/histogram/scatter/pie data, "Other" folding, nice ticks + page + desktop, phone and dark screenshots | dataviz skill: validated palette (light+dark vs our surfaces), legend for 2+ series, tooltips, data table, SVG/PNG; fixed: chart now drawn at container width (labels were 5 px on phones), better default grouping |
| JSON Viewer | `json-viewer` | COMPLETE | paths, stats, search, parse-error location + page + screenshot | upgrades partial coverage; collapsible tree, 100-item paging |
| JSON Studio | `json-studio` | COMPLETE | YAML and CSV writers + page | format/sort/minify, tree, convert |
| CSV Studio | `csv-studio` | COMPLETE | page + phone screenshot | table/profile/clean/chart/export on shared data; export CSV, TSV, JSON, Markdown |

**Family C complete (6/6). All 20 Data items built.**

### 5. Security — COMPLETE

14 inventory items: 11 built as `kit: "security"` (hub filter "Security & Tokens"), 3 already covered
and **not duplicated**: `file-hash` → Hash Generator (file mode + checksum compare), `random-hex` and
`random-base64` → Token Generator (hex / Base64URL secrets). EXIF Viewer upgrades the partial
coverage from `exif-stripper`. A site-wide test (`tests/kit/no-duplicates.test.ts`) fails on any repeated
slug or title; a similar-title scan found only intentional pairs plus two pre-existing ones (see Known issues).

| Tool | Slug | Status | Tests | Notes |
|---|---|---|---|---|
| 2FA Code Generator (TOTP) | `totp-generator` | COMPLETE | RFC 6238 vectors (SHA-1/256/512), RFC 4226, otpauth parse/build + page | component: live code, next code, setup QR |
| Encrypt File | `encrypt-file` | COMPLETE | round trip incl. name, wrong password, tamper detection + page | AES-256-GCM, PBKDF2-SHA256 600k (stored in header) |
| Decrypt File | `decrypt-file` | COMPLETE | (shared engine) + page | |
| PIN Generator | `pin-generator` | COMPLETE | weak-PIN rules, length clamps + page | |
| Random String Generator | `random-string` | COMPLETE | sets, look-alikes, entropy, unbiased sampling + page | |
| Text Redactor | `text-redactor` | COMPLETE | email/phone/Luhn cards/IBAN/IP/SSN/links/custom + page | fixed: phone before a full stop, emails inside links |
| Passphrase Generator | `passphrase-generator` | COMPLETE | word list, shape, entropy, crack time + page | own ~1,000-word list |
| Key Pair Generator | `key-pair-generator` | COMPLETE | OpenSSH blobs/fingerprints for 4 algorithms + page | PEM, JWK, OpenSSH |
| RSA Key Generator | `rsa-key-generator` | COMPLETE | PKCS#8→PKCS#1, SPKI→PKCS#1 + page | |
| SSH Key Generator | `ssh-key-generator` | COMPLETE | openssh-key-v1 structure + page + **verified with real ssh-keygen** (Ed25519, ECDSA, RSA: public key and fingerprint match) | |
| EXIF Viewer | `exif-viewer` | COMPLETE | DMS, exposure and value formatting + page | exifr; GPS card; map link opens only on click |

### 6. Design — COMPLETE

33 inventory items → **29 built** (the plan said 28, but its own list folds only 4 pages: 33 − 4 = 29).
Folded in, not built twice: `responsive-font-calculator` → `clamp-generator`, `pattern-generator` →
`css-pattern-generator`, `noise-texture-generator` → `css-noise-generator`, `svg-tools` → `svg-inspector`.
Registered as `kit: "design"`, category `"design"` in `devTools` (hub filter "Design & CSS"; breadcrumb
"Developer Tools", like Data and Security). The developer hub's filter tabs were also missing "Data & CSV";
both tabs were added.

Shared pieces added: `FormResult.preview` (sandboxed iframe, see CONTINUATION), `FormResult.swatches`,
the `colorText` field and `slider` number fields; engines in `features/kit/design/{color,units,css,bg,fonts,svg}.ts`;
component UI kit in `features/kit/design/components/ui.tsx`. Tests: `tests/kit/design.test.ts` (83).

| Tool | Slug | Status | Workspace | Notes |
|---|---|---|---|---|
| px to rem Converter | `px-to-rem` | COMPLETE | form | px↔rem/em/pt, custom root size |
| Spacing Scale Generator | `spacing-calculator` | COMPLETE | form | CSS, SCSS, Tailwind `@theme`, JSON tokens |
| Viewport Unit Calculator | `viewport-calculator` | COMPLETE | form | vw/vh/svh/dvh at common screen sizes |
| CSS clamp() Generator | `clamp-generator` | COMPLETE | form | **also covers `responsive-font-calculator`** (font-size preset); rem + vw preferred value so zoom still works |
| Type Scale Generator | `type-scale` | COMPLETE | form | named ratios, h1 at the top, live preview |
| Golden Ratio Calculator | `golden-ratio` | COMPLETE | form |  |
| 8px Grid Calculator | `grid-calculator` | COMPLETE | form | columns, gutters, snap to grid |
| Color Picker & Converter | `color-tools` | COMPLETE | form | hex/rgb/hsl/hwb/lab/lch/oklab/oklch, nearest name, tints and shades |
| Contrast Checker | `contrast-checker` | COMPLETE | form | WCAG 2 (ratio truncated, not rounded), suggested fix, Swap button |
| Color Palette Generator | `palette-generator` | COMPLETE | form | harmonies + 50–950 scale in OKLCH (different from `color-palette-extractor`, which reads a photo) |
| Color Blindness Simulator | `color-blindness-simulator` | COMPLETE | component | Machado 2009 matrices; image tab + palette tab with clash warnings |
| Box Shadow Generator | `css-shadow` | COMPLETE | form | layered smooth shadows |
| Border Radius Generator | `border-radius` | COMPLETE | form | per-corner and elliptical |
| Glassmorphism Generator | `glassmorphism-generator` | COMPLETE | form |  |
| Neumorphism Generator | `neumorphism-generator` | COMPLETE | form |  |
| Neo-Brutalism Generator | `neo-brutalism-generator` | COMPLETE | form |  |
| CSS Button Generator | `css-button-generator` | COMPLETE | form | hover, active, focus-visible, disabled, reduced motion |
| Text Shadow Generator | `text-shadow-generator` | COMPLETE | form | 7 styles (soft, lift, extrude, long, neon, outline, retro) |
| CSS Blob Generator | `css-blob-generator` | COMPLETE | form | seeded random shapes |
| CSS Gradient Generator | `gradient-generator` | COMPLETE | form | linear/radial/conic, interpolates `in oklab` / `in oklch` |
| Mesh Gradient Generator | `mesh-gradient-generator` | COMPLETE | form | seeded random layout |
| CSS Pattern Generator | `css-pattern-generator` | COMPLETE | form | **also covers `pattern-generator`**; 12 patterns, SVG data URIs where gradients can't draw them |
| Noise Texture Generator | `css-noise-generator` | COMPLETE | component | **also covers `noise-texture-generator`**; CSS (SVG `feTurbulence`) and PNG |
| Background Generator | `background-generator` | COMPLETE | component | 7 wallpaper styles, optional grain, PNG/SVG at device sizes |
| Font Pairing | `font-pairing` | COMPLETE | form | 20 pairings; Google Fonts are loaded **only after the user turns on "Load fonts"** (privacy override in the FAQ) |
| Font Preview | `font-inspector` | COMPLETE | component | local TTF/OTF/WOFF: names, metrics, axes, features, glyph grid; WOFF2 preview-only (no Brotli decoder) |
| SVG Optimizer | `svg-optimizer` | COMPLETE | text | own parser/serializer; removes editor data, scripts and handlers; bytes saved |
| SVG Viewer & Inspector | `svg-inspector` | COMPLETE | component | **also covers `svg-tools`**; preview as `<img>` (scripts never run), safety report |
| SVG to PNG | `svg-to-png` | COMPLETE | component | PNG/WebP/JPEG up to 8,192 px |

**All 29 built; none deferred.**

### 7. Business — COMPLETE

23 inventory items → **21 built**, 2 near-duplicates folded in: `markup-calculator` → `profit-margin`
(titled "Profit Margin & Markup Calculator", also works out a price from a markup) and `bill-generator` →
`invoice-generator` (a bill is an invoice; empty optional fields make a simple one). Nothing here existed on
the site before. Registered as `kit: "business"` in the **Everyday** registry (`utilityTools`, category
`"utility"`), because the Everyday hub has no category tabs and a new top-level hub would change the site's
navigation (owner's call). Hub copy now mentions invoices, quotes and receipts.

Documents: one builder (`features/kit/business/components/DocBuilder.tsx`) for all 9 types, configured by
`DOC_KINDS` in `doc.ts`. `layout.ts` lays a document out as drawing operations measured with the real font
(Arimo, already in `public/fonts`); the preview draws them as inline SVG and `pdf.ts` draws the same
operations with pdf-lib, so the preview matches the PDF. Pagination repeats the table header and numbers
pages. Opt-in "Remember my details" keeps the sender profile in localStorage. Tests: `tests/kit/business.test.ts` (48).

| Tool | Slug | Status | Workspace | Notes |
|---|---|---|---|---|
| Break-even Calculator | `break-even-calculator` | COMPLETE | form | units and revenue, contribution margin, target profit, profit table |
| Commission Calculator | `commission-calculator` | COMPLETE | form | flat, marginal tiers, whole-amount tiers; base pay |
| Conversion Rate Calculator | `conversion-rate` | COMPLETE | form | Wilson 95% range, revenue per visitor, AOV, target |
| CPC Calculator | `cpc-calculator` | COMPLETE | form | solve for CPC, cost or clicks |
| CPM Calculator | `cpm-calculator` | COMPLETE | form | solve for CPM, cost or impressions |
| CTR Calculator | `ctr-calculator` | COMPLETE | form | solve for CTR, clicks or impressions |
| ROAS Calculator | `roas-calculator` | COMPLETE | form | break-even ROAS from margin, profit after ads |
| ROI Calculator | `roi-calculator` | COMPLETE | form | other costs, annualised return, money multiple |
| Profit Margin & Markup Calculator | `profit-margin` | COMPLETE | form | **also covers `markup-calculator`**: 5 directions (cost+price, cost+margin, cost+markup, price+margin, price+markup) |
| Revenue Calculator | `revenue-calculator` | COMPLETE | form | monthly compounding projection, run rate |
| Hourly ↔ Annual Salary Calculator | `salary-calculator` | COMPLETE | form | 8 pay periods, hours/days/paid weeks |
| Freelance Rate Calculator | `freelance-rate-calculator` | COMPLETE | form | income ÷ (1 − tax) + costs, safety margin, billable hours |
| Invoice Generator | `invoice-generator` | COMPLETE | component | **also covers `bill-generator`**; tax per line or for all, CGST/SGST split, discount, shipping, part-payment, logo, total in words |
| Proforma Invoice | `proforma-invoice` | COMPLETE | component | HS code column, "not a demand for payment" notice |
| Quote / Estimate Generator | `quote-generator` | COMPLETE | component | valid-until date, acceptance signature line |
| Receipt Generator | `receipt-generator` | COMPLETE | component | PAID stamp, payment method, part-payment balance |
| Credit Note | `credit-note` | COMPLETE | component | original invoice reference |
| Purchase Order Generator | `purchase-order` | COMPLETE | component | deliver-to address, authorised-by line |
| Packing Slip | `packing-slip` | COMPLETE | component | no prices; ordered vs shipped, "to follow" |
| Expense Report | `expense-report` | COMPLETE | component | categories (with suggestions), totals by category, advance |
| Timesheet to Invoice | `invoice-hours` | COMPLETE | component | hours as 1.5 / 1:30 / 90m, per-entry rounding, per-line rates |

**All 21 built; none deferred.**

### 8. Social — COMPLETE

17 inventory items → **16 built**, 1 near-duplicate folded in: `line-break-formatter` → `caption-formatter`
(keeping blank lines is the main thing the caption formatter does). Overlap check: `word-counter` has no platform
limits, `extract-hashtags` pulls hashtags out of text (the formatter makes them), `image-resizer` only scales by
size/percent (the social resizer crops to platform sizes with safe areas), and the Text hub's bold/fancy text
generators cover Unicode styling, so none of these duplicate. Registered as `kit: "social"`: the four text tools
in the **Text** registry (category `"text"`), the twelve image tools in the **Image** registry (category
`"image"`), which gains kit support through `expandKitTools`.

Images: one canvas editor (`features/kit/social/components/ImageMaker.tsx`) for all ten template pages, each
opening on its platform size with that platform's safe-area guides (drawn on the preview only, never exported).
Background colour, gradient or photo (cover, position, darken), headline, subline and small label, bundled
fonts (Arimo, Carlito, Tinos, Cousine), PNG or JPEG at the exact size. Sizes and safe areas live in
`features/kit/social/presets.ts`; canvas drawing in `draw.ts`; counting, captions, hashtags and threads in
`text.ts`. Text is fitted automatically (shrinks until it fits the safe text box) and a contrast warning
appears below WCAG 3:1. Guide colours use theme tokens (`--c-error`, `--c-tertiary`). Tests:
`tests/kit/social.test.ts` (34).

| Tool | Slug | Status | Workspace | Notes |
|---|---|---|---|---|
| Caption Formatter | `caption-formatter` | COMPLETE | text | **also covers `line-break-formatter`**; keeps blank lines, tidies and moves hashtags |
| Hashtag Formatter | `hashtag-formatter` | COMPLETE | text | words → unique #CamelCase tags |
| Social Character Counter | `social-character-counter` | COMPLETE | component | X weighted count, graphemes, SMS segments, SEO title/description |
| Thread Splitter | `thread-splitter` | COMPLETE | text | X / Threads / Bluesky / Mastodon limits, numbered posts |
| Social Image Maker | `social-image-maker` | COMPLETE | component | every preset |
| Instagram Post | `instagram-post-image` | COMPLETE | component | 1080×1080, profile-grid crop guide |
| Instagram Story | `instagram-story-image` | COMPLETE | component | 1080×1920, top/bottom UI zones |
| LinkedIn Banner | `linkedin-banner-image` | COMPLETE | component | 1584×396, profile photo zone |
| LinkedIn Post | `linkedin-post-image` | COMPLETE | component | 1200×627 |
| Open Graph Image | `og-image-maker` | COMPLETE | component | 1200×630, square-crop guide |
| X Header | `x-header-image` | COMPLETE | component | 1500×500, avatar overlap guide |
| X Post Image | `x-post-image` | COMPLETE | component | 1600×900 |
| YouTube Banner | `youtube-banner-image` | COMPLETE | component | 2560×1440, TV/desktop/mobile safe areas |
| YouTube Thumbnail | `youtube-thumbnail-image` | COMPLETE | component | 1280×720, timestamp zone |
| Social Image Resizer | `social-image-resizer` | COMPLETE | component | crop / fit with blur or colour, several sizes, ZIP |
| Profile Picture Maker | `profile-picture-maker` | COMPLETE | component | round or square, zoom, ring, background |

### 9. Files — COMPLETE

12 inventory items → **9 planned**, 3 near-duplicates folded in: `zip-browser` → `zip-tool` (the extractor lists
the archive first), `file-type-detector` → `file-inspector` (type detection is the inspector's first result),
`folder-inspector` → `file-size-analyzer` (one folder analysis: sizes, counts by type, largest files).
Overlap check: `hash-generator` hashes one file (File Compare and Duplicate Finder compare files), `hex-encoder`
works on text (the Hex Viewer shows a file's bytes), `mime-lookup` maps extensions (the Inspector reads the
content), `image-resizer`/`image-compressor` handle one image (the batch processor handles many and zips them).
Registered as `kit: "files"`: eight on the **Everyday** hub (category `"utility"`, as Business), the batch
image processor on the **Image** hub. Everything runs on the File API; `fflate` for ZIPs; SHA-256 via Web Crypto.

| Tool | Slug | Status | Workspace | Notes |
|---|---|---|---|---|
| ZIP Extractor | `zip-tool` | COMPLETE | component | **also covers `zip-browser`**; list with sizes/dates, extract one, selected (ZIP) or all to a folder |
| ZIP Creator | `zip-create` | COMPLETE | component | files and folders, keeps paths, compression level |
| Batch Rename | `batch-rename` | COMPLETE | component | template tokens, find/replace, numbering, case; preview, clash check, ZIP |
| Duplicate File Finder | `duplicate-files` | COMPLETE | component | size then SHA-256; groups, wasted space, CSV |
| File Compare | `file-compare` | COMPLETE | component | identical or not, first difference with hex context |
| File Inspector | `file-inspector` | COMPLETE | component | **also covers `file-type-detector`**; signatures, extension mismatch, entropy, hashes |
| File Size Analyzer | `file-size-analyzer` | COMPLETE | component | **also covers `folder-inspector`**; folder tree by size, types, largest files |
| Hex Viewer | `hex-viewer` | COMPLETE | component | virtual scrolling, go to offset, search, data inspector |
| Batch Image Processor | `batch-images` | COMPLETE | component | resize, convert, compress many images to a ZIP (Image hub) |

### 10. Images — COMPLETE

86 inventory items: 9 already covered or partial before this work, 77 missing → **64 built**, 15 folded into
existing tools. The owner chose (2026-12-12) to give every preset of a shared tool its own page, as the Social
image makers did: format pairs, single effects and window/device frames each get a page that opens the shared
tool with that preset chosen and only its controls shown.

Folded in, not built: `batch-compress`, `batch-convert`, `batch-resize` → `batch-images`; `image-optimizer` →
`image-compressor` (already encodes WebP/AVIF); `circle-crop` → `profile-picture-maker`; `image-color-blindness` →
`color-blindness-simulator` (has an image tab); `image-to-ico` → `favicon-generator` (builds a multi-size .ico);
`remove-white-background` → `remove-background` (white is one of its colours); `image-pixelate` → `image-redact`
(pixelate is one of its methods); `screenshot-stitch-horizontal`, `screenshot-stitch-vertical` → `image-combine`;
`batch-crop`, `batch-rotate` → `image-transform` (one image or hundreds); `image-flip` → `image-rotate`;
`image-metadata` → `exif-viewer` (Security hub; already reads EXIF, GPS, IPTC and XMP).

All on the **Image** hub, kit `"images"`. Shared engines in `features/kit/images/` (pixel effects, geometry, colour
keying, GIF via `gifenc`); AVIF/WebP encoding reuses `features/image-tools/engines/imageEngine.ts`.

| Batch | Tools |
|---|---|
| A. Converters (11) | `image-convert` + presets `png-to-jpg`, `jpg-to-png`, `png-to-webp`, `jpg-to-webp`, `webp-to-jpg`, `webp-to-png`, `avif-to-jpg`, `avif-to-png`, `gif-to-png`, `bmp-to-png` |
| B. Effects (21) | `image-effects` + presets `grayscale-image`, `sepia-filter`, `invert-image`, `threshold-image`, `posterize-image`, `solarize-image`, `gamma-correction`, `hue-shift`, `colorize-image`, `duotone-generator`, `blur-image`, `sharpen-image`, `edge-detection`, `emboss-image`, `film-grain`, `vignette-effect`, `halftone-generator`, `pixel-art-maker`, `photo-to-sketch`; and `image-filters` (film looks) |
| C. Geometry (9) | `image-crop`, `image-transform`, `image-rotate`, `rounded-corners`, `image-border`, `image-split`, `image-combine`, `contact-sheet`, `sprite-sheet-generator` |
| D. Text and covering (5) | `add-text-to-image`, `add-caption`, `meme-generator`, `image-watermark`, `image-redact` |
| E. Screenshots (6) | `screenshot-studio` + presets `browser-mockup`, `macos-window-frame`, `windows-window-frame`, `phone-mockup`, `laptop-mockup` |
| F. Backgrounds (3) | `remove-background`, `green-screen-remover`, `signature-extractor` |
| G. Other (9) | `gif-maker`, `image-compare`, `image-dimensions`, `image-to-ascii`, `image-viewer`, `placeholder-image`, `text-favicon`, `app-icon-generator`, `photo-editor` |

### 11. PDF — COMPLETE

62 inventory items: 23 covered by the original 29 PDF tools, 39 missing → **34 built**, 5 folded into existing
tools: `pdf-delete-blank` (remove pages by range) → `delete-pages` (already takes ranges); `pdf-page-counter` →
`pdf-page-size` (both list pages with paper sizes); `pdf-studio` → `pdf-editor` (same all-in-one idea);
`pdf-extract-odd-even` → `extract-pages` (gains Odd and Even buttons); `pdf-to-webp` → `pdf-to-jpg` (gains WebP).
Following the owner's preset-page decision, tools that share an engine but answer a different search get their own
page with that preset chosen (page numbers / Bates / header & footer / date share one stamping engine; the four
inspectors share one reader; the viewer and presentation mode share one viewer; editor, annotate and sign share
one editor).

They join the **PDF hub** (`data/pdfTools.ts` registry, `PdfToolShell` pages, `features/pdf-tools/` workspaces) so
they match the existing 29. Two new hub categories: `edit` ("Edit, Sign & Stamp") and `inspect` ("View & Inspect").
Engines: `pdf-lib` (stamping, page geometry, inspection), `pdfjs-dist` (rendering, text, images), the vendored qpdf
WASM in `pdfstudio` (passwords, permissions, interleave, attachments). No new dependencies.

| Batch | Tools |
|---|---|
| A. Stamp (5) | `add-page-numbers`, `bates-numbering`, `pdf-header-footer`, `add-date-to-pdf`, `watermark-pdf` |
| B. Pages (7) | `add-pdf-margins`, `resize-pdf`, `crop-pdf`, `pdf-booklet`, `duplicate-pdf-pages`, `reverse-pdf`, `merge-front-back-scans` |
| C. Security (4) | `protect-pdf`, `unlock-pdf`, `change-pdf-password`, `restrict-pdf` |
| D. Inspect (10) | `pdf-structure-inspector`, `pdf-font-inspector`, `pdf-color-space-inspector`, `pdf-version-checker`, `pdf-page-size`, `pdf-size-analyzer`, `pdf-metadata-editor`, `pdf-attachments`, `pdf-word-counter`, `extract-pdf-images` |
| E. View (4) | `pdf-viewer`, `pdf-presentation`, `pdf-screenshot`, `compare-pdf` |
| F. Edit (4) | `pdf-editor`, `annotate-pdf`, `sign-pdf`, `redact-pdf` |
| Folds | Odd/Even buttons in `extract-pages`; WebP output in `pdf-to-jpg` |

## Completed categories

### Text — COMPLETE (2026-12-11)

37 of 38 items built (36 missing + Markdown to HTML upgraded from partial); LaTeX Editor deferred with reason.

Category verification:
- Unit tests: full suite **327/327** (original 194 + 133 new) — no regressions
- `npx tsc --noEmit`: clean
- Clean production build: 130 pages (was 93), shared JS unchanged at 104 kB
- Routes: all 44 Text tool pages (7 original + 37 new) return 200; original JSON/PDF/image/QR tools 200; `/text-tools` hub lists the new tools; sitemap has 116 tool URLs
- Browser click test (production): 46/46 pages ok (home, hub, 44 tools), 328 buttons clicked, 0 JS errors, 0 failed renders
- Responsive: checked at 390 px — options wrap, panes stack, no overflow
- Note: a first build attempt failed (`Cannot find module './897.js'`) because an orphaned QA dev server was writing into the same `.next-qa` folder; a clean rebuild fixed it. Not a code defect.

### Utilities — COMPLETE (2026-12-11)

All 78 missing Utilities tools built (form, text and component workspaces); none deferred.

Category verification:
- Unit tests: full suite **479/479** (152 Utilities) — no regressions
- `npx tsc --noEmit`: clean
- Clean production build: 209 pages, shared JS 105 kB
- Routes: every tool linked from the new `/utilities` hub (104 pages incl. related-tool links) returns 200; all hubs, sitemap (203 URLs) and robots 200
- Browser click test (production): 106/106 pages ok (home, hub, 104 tools), 814 buttons clicked, 0 JS errors, 0 failed renders
- Responsive: 390 px checked on calculator pro, barcode, loan and time-zone pages. Wide result tables scroll sideways; added a "swipe" hint on phones and keyboard focus for the scroll area
- Navigation: new `/utilities` hub ("Everyday" in header, footer and homepage section); tool breadcrumbs now point to it instead of `/#everyday`
- Also fixed: the 404 page still said "all 33 utilities" and pushed people to Developer Tools; it now sends them home

### Developer — COMPLETE (2026-12-12)

All 72 items built (69 missing + 3 partial upgraded); none deferred. Overlaps resolved: `timestamp-converter`
is a two-way format converter (Utilities `unix-timestamp` stays the live clock); `html-playground` adds
separate HTML/CSS/JS panes, Run and a console to what `html-viewer` does; `mock-json` and
`mock-data-generator` generate records from templates/datasets, where `api-mock-generator` makes API
response scenarios.

Category verification:
- Unit tests: full suite **621/621** (142 Developer) — no regressions
- `npx tsc --noEmit`: clean
- Clean production build: 281 pages, shared JS 105 kB unchanged, tool pages 113 kB first load.
  Developer engine chunk 60 kB gzip + specs 14 kB gzip, loaded only on Developer tool pages
  (possible later optimisation: split the engine per family)
- Routes: all 129 pages linked from `/developer-tools` return 200 (72 new ones all listed on the hub); hubs, sitemap (275 URLs) 200
- Browser click test (production): 131/131 pages ok (home, hub, 129 tools), 0 JS errors
- Browser probe (`scripts/qa/probe-playgrounds.mjs`, production): 8/8 — JS runs, fetch blocked, error lines mapped,
  endless loop stopped at 5 s with the page responsive, HTML console forwarded, sandbox has no same-origin,
  CSS examples load, code highlighted
- Responsive: 390 px checked on subnet calculator, HTTP client, JS playground, chmod, headers reference
- Fixed during verification: HTTP client showed a "GET has no body" note on first load

### Data and Security — COMPLETE (2026-12-12)

Data: 20/20 built. Security: 11 built + 3 covered by existing tools (not duplicated).

Verification:
- Unit tests: full suite **679/679** (17 files); `npx tsc --noEmit` clean
- Clean production build: 312 pages, shared JS 105 kB
- Browser click test (production): 32/32 pages (developer hub + every Data and Security tool), 0 errors
- SSH keys verified with the real `ssh-keygen` (Ed25519, ECDSA P-256, RSA 2048)
- Layout audit (390/768/1440, dev server) over every kit page built before Data family C:
  604 checks ok. Flags reviewed, none real: QR scanner's visually hidden file input (audit now skips
  1×1 inputs), JWT token's wrapped inline spans (bounding boxes of wrapped inline text), and 3 pages the
  dev server was slow to compile (they pass in production). Data family C and Security pages were checked by
  screenshot (desktop, phone, dark) but not by the layout audit at the time; it was run in the Design session (all ok after one JSON Viewer fix).
- Fixed from screenshots: number display (4 decimals), box plot outlier labels, chart drawn at container
  width (was 5 px labels on phones), JSON tree alignment, chart default grouping, two tap targets in the
  shared shell (hub breadcrumb, home "Try it").

### Design — COMPLETE (2026-12-12)

29 built (33 inventory pages, 4 near-duplicates folded into other tools); none deferred.

Verification:
- Unit tests: full suite **762/762** (18 files, 83 Design); `npx tsc --noEmit` clean
- Clean production build: 341 pages, shared JS 105 kB unchanged. The build's "Circular dependency between
  chunks with runtime" warning also appears on `main` (checked with a build of `main`), so it is not new
- Routes: all 29 `/tools/<slug>` return 200; sitemap 335 URLs
- Browser click test (production): 30/30 pages (developer hub + 29 tools), 196 buttons, 0 JS errors
- Layout audit (production, 390/768/1440): 141 checks over the 29 Design pages, the developer hub, Data family C
  and every Security page (the audit left over from the last category). Only failure: JSON Viewer's tree
  toggles were 20×24 px; widened to 24×24 and re-audited ok
- Hard-coded colours: none in UI chrome. Only user-content defaults (palettes, base colours), picker fallbacks
  and the preview iframe's default background
- Screenshots (desktop, phone, dark) of every custom interface and preview; fixed from them: clamp unit label,
  swatch order, Font Pairing select labels, colour-blindness clash list length, a hidden copy button in the
  glyph grid

### Business — COMPLETE (2026-12-12)

21 built (23 inventory pages, 2 folded in); none deferred.

Verification:
- Unit tests: full suite **810/810** (19 files, 48 Business); `npx tsc --noEmit` clean
- Clean production build: 362 pages, shared JS 106 kB (+1 kB of registry data); the circular-chunk warning
  is the same one `main` has
- Routes: all 21 `/tools/<slug>` and both `/fonts/Arimo-*.ttf` return 200; sitemap 356 URLs; Everyday hub lists the tools
- Browser click test (production): 22/22 pages (Everyday hub + 21 tools), 158 clicks, 0 JS errors
- Real downloads in Edge (production): invoice, packing slip and expense report PDFs saved and rendered with
  pdf.js; text extractable, ~73 KB each
- Layout audit (production, 390/768/1440): 66/66 ok
- Hard-coded colours: only the document paper (white), the logo backing and the JPEG flatten fill
- Screenshots: invoice (desktop), expense report and freelance rate (phone, dark); fixed from them: duplicate
  "Bill to"/"From" headings in the address blocks
- Fixed during testing: amounts typed as words ("two") were read as 0 instead of being flagged

### Social — COMPLETE (2026-12-12)

16 built (17 inventory pages, 1 folded in); none deferred. 4 on the Text hub, 12 on the Image hub (which now
gets kit tools through `expandKitTools`); both hub intros mention them.

Verification:
- Unit tests: full suite **849/849** (21 files, 34 Social); `npx tsc --noEmit` clean
- Clean production build: 378 pages; only the circular-chunk warning `main` also has
- Routes: all 16 `/tools/<slug>`, `/text-tools` and `/image-tools` return 200; sitemap 372 URLs
- Browser click test (production): 16/16 pages, 111 clicks, 0 errors
- Layout audit (production, 390/768/1440): 48/48 ok after one fix (single-size heading wrapped into its size label on phones)
- Real downloads in Edge: YouTube thumbnail PNG exactly 1280 × 720 with no guides in it; profile picture
  800 × 800 PNG with transparency; resizer ZIP with all 5 chosen sizes as JPEG
- Hard-coded colours: only the user's design values (quick looks, defaults); UI uses theme tokens
- Screenshots: image maker, YouTube banner (dark), resizer and profile picture with a photo, story (phone),
  character counter, thread splitter. Fixed from them: default blue and Sunset orange were below 3:1 with white
  text (the contrast warning showed on load), safe-area labels covered the headline, resizer cards stretched
  to the tallest card

### Files — COMPLETE (2026-12-12)

9 built (12 inventory pages, 3 folded in); none deferred. 8 on the Everyday hub, Batch Image Processor on the
Image hub. Shared engines in `features/kit/files/` (`zip.ts` central-directory reader with ZIP64 and unsafe-path
checks, `detect.ts` ~85 signatures, `rename.ts`, `folder.ts`, `bytes.ts`, `images.ts`); shared picker
`components/pick.tsx` (`FilesDrop`: files, folders, drag-drop of folders).

Also fixed: **related links across hubs.** A kit tool's related slugs were resolved only inside its own
registry, so links to tools on other hubs were silently dropped (40 earlier tools showed fewer related tools
than defined). `expandKitTools` now keeps `relatedSlugs` and `app/tools/[slug]/page.tsx` resolves them against
every registry (`data/related.ts`). Seven dead related slugs in Developer and Design were repointed
(e.g. `json-minifier` → `json-formatter`, `css-formatter` → `css-beautifier`). Test: `tests/kit/related.test.ts`.

Verification:
- Unit tests: full suite **887/887** (23 files, 35 Files, plus the related-links test); `npx tsc --noEmit` clean
- Clean production build: 387 pages; only the circular-chunk warning `main` also has
- Routes: all 9 `/tools/<slug>`, `/utilities` and `/image-tools` return 200; sitemap 381 URLs
- Browser click test (production): 9/9 pages, 0 errors
- Layout audit (production, 390/768/1440): 27/27 ok
- Real downloads in Edge: ZIP Creator archive passes its CRC check; Batch Image Processor turned a 2400 × 1200
  PNG into a 1600 × 800 JPEG inside `images.zip` (fit inside 1600 × 1600)
- Screenshots: ZIP Extractor (desktop, phone dark), File Inspector (dark, extension-mismatch alert), Hex Viewer,
  Batch Rename (phone), Batch Image Processor. Fixed from them: ZIP folder count was 0 for archives without
  folder entries (now derived from paths), "1 path try" grammar

### Images — COMPLETE (2026-12-12)

64 built (86 inventory pages: 9 covered before, 15 folded in); none deferred. All on the Image hub (kit
`"images"`, `data/kit/images.ts`). Preset pages (10 format pairs, 19 single effects, 5 frames) open a shared
tool with that preset chosen, as the owner asked. Engines in `features/kit/images/`: `effects.ts` (pixel
effects and adjustments), `registry.ts` (effect parameters, film looks), `geometry.ts` (ratios, crop, split,
combine, contact sheet, sprite packing), `transform.ts`, `textdraw.ts`, `frames.ts` (window and device
frames), `keying.ts` (solid-colour removal, chroma key, Otsu ink extraction), `ascii.ts`, `gif.ts` (with
`gifenc`, MIT, new dependency), `compare.ts`, `dims.ts`, `placeholder.ts`, `appicons.ts`. Shared UI in
`components/shared.tsx` (`useSingleImage`, `ImageDrop`, `PxView`, `ExportBar` with PNG/JPG/WebP/AVIF) and
`components/ImageList.tsx` (ordered multi-image list). Every tool previews on a copy at most 1100 px long and
applies the edit to the full image on download.

The Image hub now has 85 tools with search but no filter tabs, like the Text and Utilities hubs. Tabs would need
a sub-category field on hub cards (the `category` field also drives the JSON-LD type); left as a possible
follow-up.

Verification:
- Unit tests: full suite **932/932** (24 files; 45 Images); `npx tsc --noEmit` clean
- Clean production build: 449 prerendered routes (435 tool pages); only the circular-chunk warning `main` also has
- Routes: all 64 `/tools/<slug>` and `/image-tools` return 200; sitemap has 436 `/tools/` URLs
- Browser click test (production): 65/65 pages (hub + 64), 0 errors
- Layout audit (production, 390/768/1440): 195/195 ok
- Real downloads in Edge: GIF Maker (480 × 320, 5 frames at 500 ms, loops forever); App Icon Generator ZIP
  (40 files, every `Contents.json` entry present, iOS icons opaque, Android foreground transparent); Text Favicon
  package (`.ico` with 16/32/48 px, every PNG, manifest); PNG to JPG and Photo Editor and Grayscale kept the full
  2400 × 1200
- Screenshots: every tool with a sample loaded at desktop, phone and dark. Fixed from them (earlier batches):
  crop dimming overlay escaping its box, frame shadow holes, Otsu picking the edge of a flat optimum; (batch G)
  the print-resolution menu cutting off its label, the viewer growing past 760 px on tall screens

### PDF — COMPLETE (2026-12-12)

34 built (62 inventory pages: 23 covered by the original 29 PDF tools, 5 folded in); none deferred. All on the PDF
hub (`data/pdfToolsMore.ts`, appended to `PDF_TOOLS`), which now lists 63 tools; the hub card on every PDF page
counts them instead of saying "All 29 tools". Workspaces in `features/pdf-tools/workspaces/more/` (slug → export in
`loaders.tsx`); engines `pages.ts`, `security.ts`, `inspect.ts`, `view.ts`, `edit.ts`, `stamp.ts` in
`features/pdf-tools/engines/`. `PdfTool.howTo` overrides steps 2 and 3 of the How-to block (read-only tools say
"Use the findings"). Folds: Odd/Even buttons in Extract Pages; WebP output (quality slider, white page background)
in PDF to JPG.

Redaction removes content for real: pages with boxes are rendered to images with the boxes burned in, every
reference to the old page is rewritten, fields on it and the structure tree are dropped, and qpdf rewrites the file
so unreferenced objects (the old text) are not written. Found in the real-download check and fixed: search skipped
text that is not horizontal on screen, so matches on a page with `/Rotate 90` were never boxed and the text stayed
in the file. Search now boxes text running in any of the four directions (`textRunFrom`), places each match by
measured letter widths (canvas `measureText`) with margin past both ends, and tells the user about matches on
slanted text that it cannot box.

Verification:
- Unit tests: full suite **980/980** (30 files; 48 in the six new PDF test files); `npx tsc --noEmit` clean
- Clean production build: 485 prerendered routes; only the circular-chunk warning `main` also has
- Routes: all 34 new pages, `/tools/pdf`, Extract Pages and PDF to JPG return 200; sitemap has 470 `/tools/` URLs
- Browser click test (production): 37/37 pages, 0 errors
- Layout audit (production, 390/768/1440): **111/111 ok** after raising three shared, pre-existing PDF tap
  targets under 24 px (the "View all PDF tools" link, accordion headers, hub FAQ rows) to 28 px
- Real downloads in Edge: booklet (6 pages → 4 landscape sides), reverse (order and the rotated page kept),
  protect (needs the password, rejects a wrong one, opens with the right one), PDF Screenshot (1653 × 2339 px =
  A4 at 200 DPI), redact (searched "Revenue" on all 6 pages including the rotated one; no stream in the output
  holds the text, plain or hex)
- Screenshots: every new tool with a sample loaded at desktop; view and edit tools also at phone and dark

## Final regression requirement (Phase 6, requested by the owner)

When every category is complete, run regression tests on **every tool on the site** (original 78 and all new ones): full `npx vitest run`, `npx tsc --noEmit`, a clean production build, a 200 check on every route, and `scripts/qa/click-test.mjs` on every tool page. Record the per-tool result here before the project is called done.

## Deferred tools (revisit in Phase 6)

| Tool | Category | Reason |
|---|---|---|
| LaTeX Editor (`latex-editor`) | Text | Real compilation needs a WebAssembly TeX engine plus on-demand TeX Live packages (hundreds of MB) served from a package mirror. Needs a hosting decision (e.g. Cloudflare R2, given the 25 MiB asset limit) and a privacy decision about third-party package servers. |

## Known issues

- Two near-duplicate pairs existed before this work (initial commit): `sql-query-formatter` vs `sql-formatter`,
  and `css-beautifier` (Beautifier & Minifier) vs `css-minifier`. Left in place pending the owner's decision,
  since removing a page drops its URL.

- **pdf-lib font subsetting corrupts Arimo** (found while building Business, 2026-12-12): with
  `embedFont(bytes, { subset: true })` most letters render blank in PDF viewers (pdf.js, Poppler), although copying
  the text still works. **Fixed (owner approved, 2026-12-12):** every PDF that embeds a bundled font now goes
  through `embedPrunedFont` / `embedPdfFont` in `features/pdf-tools/engines/pdfFonts.ts`, which embeds with
  `subset: false` and, on save, swaps in a copy with unused outlines emptied (`pruneFont.ts`, glyph ids unchanged).
  This covers Text to PDF (all three typefaces), Markdown to PDF, HTML to PDF headers/footers and the Business
  documents. Checked by rendering the output with pdf.js; `tests/pdfFonts.test.ts` guards it. Output stays small
  (a one-page Text to PDF is ~19 KB).

- Port 3000 on the developer machine was serving a partly overwritten `.next` build (404/500). Fix: stop the server, delete `.next`, `npm run build`, `npm start` (or use `npm run dev`). Not a code defect: every route returns 200 on a clean build.
