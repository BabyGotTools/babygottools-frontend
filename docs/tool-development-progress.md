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
| 6 | Design | 33 | CSS generators with live preview; no dependencies | preview workspace | PENDING |
| 7 | Business | 23 | Calculators + printable documents (`pdf-lib` installed) | calculator workspace, document builder | PENDING |
| 8 | Social | 17 | Canvas image templates and text formatters | canvas workspace | PENDING |
| 9 | Files | 12 | File API + `fflate` (installed) | file input workspace | PENDING |
| 10 | Images | 77 | Canvas processing; some need large models (background removal) | canvas workspace, file input | PENDING |
| 11 | PDF | 39 | `pdf-lib` / `pdfjs-dist` installed; editors and redaction are complex | existing PDF shell | PENDING |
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

## Final regression requirement (Phase 6, requested by the owner)

When every category is complete, run regression tests on **every tool on the site** (original 78 and all new ones): full `npx vitest run`, `npx tsc --noEmit`, a clean production build, a 200 check on every route, and `scripts/qa/click-test.mjs` on every tool page. Record the per-tool result here before the project is called done.

## Deferred tools (revisit in Phase 6)

| Tool | Category | Reason |
|---|---|---|
| LaTeX Editor (`latex-editor`) | Text | Real compilation needs a WebAssembly TeX engine plus on-demand TeX Live packages (hundreds of MB) served from a package mirror. Needs a hosting decision (e.g. Cloudflare R2, given the 25 MiB asset limit) and a privacy decision about third-party package servers. |

## Known issues

- Port 3000 on the developer machine was serving a partly overwritten `.next` build (404/500). Fix: stop the server, delete `.next`, `npm run build`, `npm start` (or use `npm run dev`). Not a code defect: every route returns 200 on a clean build.
