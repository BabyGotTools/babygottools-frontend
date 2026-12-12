# Tool inventory: JellyKit vs Baby Got Tools

Generated 2026-12-10 from https://jellykit.site/sitemap.xml (549 English tool pages) and its 12 category pages, cross-checked: every sitemap tool appears on a category page and vice versa.
This file is the master list. Status changes are recorded in `docs/tool-development-progress.md`; this table is regenerated only if JellyKit changes.

Status: **COVERED** = an existing tool here does the job · **PARTIAL** = an existing tool does part of it · **MISSING** = not built yet.
A tool's category is JellyKit's primary category for it; some JellyKit tools are also listed under a second category (noted).

**Totals:** 549 JellyKit tools · 84 covered · 8 partial · 457 missing · 78 tools live here today, 21 of them with no JellyKit equivalent.

| Category | JellyKit tools | Covered | Partial | Missing |
|---|---:|---:|---:|---:|
| text | 61 | 23 | 1 | 37 |
| utilities | 79 | 1 | 0 | 78 |
| developer | 91 | 19 | 3 | 69 |
| data | 25 | 5 | 1 | 19 |
| security | 20 | 6 | 1 | 13 |
| design | 33 | 0 | 0 | 33 |
| business | 23 | 0 | 0 | 23 |
| social | 17 | 0 | 0 | 17 |
| files | 12 | 0 | 0 | 12 |
| images | 86 | 7 | 2 | 77 |
| pdf | 62 | 23 | 0 | 39 |
| media | 40 | 0 | 0 | 40 |

## Text (61)

| JellyKit tool | JellyKit slug | What it does | Status | Our tool | Note |
|---|---|---|---|---|---|
| Bold Text Generator | `bold-text-generator` | 𝐁𝐨𝐥𝐝 Unicode text for posts and bios (also in social) | MISSING |  |  |
| Bubble Text | `bubble-text` | Ⓒⓘⓡⓒⓛⓔⓓ and squared letters (also in social) | MISSING |  |  |
| Cursive Text Generator | `cursive-text-generator` | 𝒮𝒸𝓇𝒾𝓅𝓉 and cursive Unicode letters (also in social) | MISSING |  |  |
| Duplicate Word Finder | `duplicate-word-finder` | Overused words and accidental doubles like “the the” | MISSING |  |  |
| Extract Emails | `extract-emails` | Find every email address | MISSING |  |  |
| Extract Hashtags | `extract-hashtags` | Collect #hashtags from posts (also in social) | MISSING |  |  |
| Extract Mentions | `extract-mentions` | Collect @mentions from posts (also in social) | MISSING |  |  |
| Extract Numbers | `extract-numbers` | Pull every number out of text | MISSING |  |  |
| Extract Phone Numbers | `extract-phone-numbers` | Find phone numbers in text | MISSING |  |  |
| Extract URLs | `extract-urls` | Pull every link out of text | MISSING |  |  |
| Fancy Text Generator | `fancy-text-generator` | 30 Unicode styles: bold, script, bubbles, upside-down, that paste anywhere (also in social) | MISSING |  |  |
| Fancy Text to Plain Text | `fancy-to-plain-text` | Turn Unicode-styled text back into normal letters | MISSING |  |  |
| Find & Replace | `find-replace` | Replace text with plain or regex search | MISSING |  |  |
| HTML to Markdown | `html-to-markdown` | Convert HTML (sanitized first) into Markdown | MISSING |  |  |
| Italic Text Generator | `italic-text-generator` | 𝘐𝘵𝘢𝘭𝘪𝘤 Unicode text that pastes anywhere (also in social) | MISSING |  |  |
| LaTeX Editor | `latex-editor` | Write LaTeX and compile real PDFs in your browser with TeX Live (also in pdf) | MISSING |  |  |
| Line Numbers | `line-numbers` | Add or remove line numbers | MISSING |  |  |
| Markdown Diff | `markdown-diff` | Compare two Markdown documents line by line | MISSING |  |  |
| Markdown Formatter | `markdown-formatter` | Consistent headings, bullets and spacing | MISSING |  |  |
| Markdown Link Extractor | `markdown-link-extractor` | Every link, image and reference in a Markdown file | MISSING |  |  |
| Markdown TOC Generator | `markdown-toc` | Table of contents with GitHub-style anchors | MISSING |  |  |
| path/case | `path-case` | Convert text to path/case (also in developer) | MISSING |  |  |
| Remove Empty Lines | `remove-empty-lines` | Delete blank lines | MISSING |  |  |
| Remove Extra Spaces | `remove-extra-spaces` | Collapse runs of spaces into one | MISSING |  |  |
| Repeated Phrase Finder | `repeated-phrase-finder` | Phrases you used more than once | MISSING |  |  |
| Reverse Lines | `reverse-lines` | Flip the order of lines | MISSING |  |  |
| Shuffle Lines | `shuffle-lines` | Randomize the order of lines | MISSING |  |  |
| Slug Generator | `slug-generator` | Turn titles into clean URL slugs (also in developer) | MISSING |  |  |
| Small Caps Text | `small-caps-text` | sᴍᴀʟʟ ᴄᴀᴘs Unicode text (also in social) | MISSING |  |  |
| Smart Quotes to Straight | `smart-quotes` | Replace curly quotes and apostrophes with straight ones | MISSING |  |  |
| Sort Lines | `sort-lines` | Alphabetical, natural or by length | MISSING |  |  |
| Strikethrough Text | `strikethrough-text` | S̶t̶r̶i̶k̶e̶ through text with combining marks (also in social) | MISSING |  |  |
| Strip HTML Tags | `strip-html-tags` | Plain text from HTML markup | MISSING |  |  |
| Text Cleaner | `text-cleaner` | Trim, dedupe, sort and clean up messy text | MISSING |  |  |
| Trim Whitespace | `trim-whitespace` | Remove spaces at the start and end of every line | MISSING |  |  |
| Upside Down Text | `upside-down-text` | Flip text upside down (ʇxǝʇ uʍop ǝpısdn) (also in social) | MISSING |  |  |
| Whitespace Visualizer | `whitespace-visualizer` | Reveal tabs, NBSPs and invisible characters (also in developer) | MISSING |  |  |
| camelCase | `camel-case` | Convert text to camelCase (also in developer) | COVERED | `case-converter` | camelCase mode |
| Case Converter | `case-converter` | UPPER, lower, Title, Sentence and code cases | COVERED | `case-converter` |  |
| Character Counter | `character-counter` | Characters with and without spaces, bytes | COVERED | `word-counter` | character totals in Word & Character Counter |
| CONSTANT_CASE | `constant-case` | Convert text to CONSTANT_CASE (also in developer) | COVERED | `case-converter` | CONSTANT_CASE mode |
| dot.case | `dot-case` | Convert text to dot.case (also in developer) | COVERED | `case-converter` | dot.case mode |
| kebab-case | `kebab-case` | Convert text to kebab-case (also in developer) | COVERED | `case-converter` | kebab-case mode |
| Line Counter | `line-counter` | Lines, blank lines and the longest line | COVERED | `word-counter` |  |
| Lorem Ipsum | `lorem-ipsum` | Placeholder paragraphs, sentences or words (also in design) | COVERED | `lorem-ipsum-generator` |  |
| lowercase | `lowercase` | Convert text to lowercase (also in developer) | COVERED | `case-converter` | lower mode |
| Markdown Editor | `markdown-editor` | Write Markdown with a live, sanitized preview | COVERED | `markdown-live-preview` | live editor + preview |
| Markdown Preview | `markdown-preview` | Render a Markdown file full-width | COVERED | `markdown-live-preview` |  |
| Markdown to HTML | `markdown-to-html` | Convert Markdown to clean, sanitized HTML | PARTIAL | `markdown-live-preview` | renders HTML; check export |
| Paragraph Counter | `paragraph-counter` | How many paragraphs, words per paragraph | COVERED | `word-counter` |  |
| PascalCase | `pascal-case` | Convert text to PascalCase (also in developer) | COVERED | `case-converter` | PascalCase mode |
| Reading Time | `reading-time` | Estimate reading and speaking time | COVERED | `word-counter` | reading and speaking time |
| Remove Duplicate Lines | `remove-duplicate-lines` | Keep the first of every repeated line | COVERED | `remove-duplicate-lines` |  |
| Sentence case | `sentence-case` | Convert text to Sentence case (also in developer) | COVERED | `case-converter` | Sentence mode |
| Sentence Counter | `sentence-counter` | Sentences, average length and readability | COVERED | `word-counter` |  |
| snake_case | `snake-case` | Convert text to snake_case (also in developer) | COVERED | `case-converter` | snake_case mode |
| Text Analyzer | `text-analyzer` | Words, sentences, paragraphs, reading time | COVERED | `word-counter` | keyword density + totals |
| Text Diff | `text-diff` | Compare two versions of any text | COVERED | `text-diff` |  |
| Title Case | `title-case` | Convert text to Title Case (also in developer) | COVERED | `case-converter` | Title mode |
| UPPERCASE | `uppercase` | Convert text to UPPERCASE (also in developer) | COVERED | `case-converter` | UPPER mode |
| Word Counter | `word-counter` | Count words as you type or paste | COVERED | `word-counter` |  |

## Utilities (79)

| JellyKit tool | JellyKit slug | What it does | Status | Our tool | Note |
|---|---|---|---|---|---|
| Add / Subtract Days | `add-days` | The date N days before or after another | MISSING |  |  |
| Age Calculator | `age-calculator` | Exact age in years, months and days, and the next birthday | MISSING |  |  |
| Amount in Words (Cheque Writer) | `amount-in-words` | Money amounts written out for cheques and invoices (also in business) | MISSING |  |  |
| Area Converter | `area-converter` | Convert area units instantly | MISSING |  |  |
| Aspect Ratio Calculator | `aspect-ratio` | Calculate and scale dimensions by ratio (also in design) | MISSING |  |  |
| Average Calculator | `average-calculator` | Mean, sum and count of a list of numbers | MISSING |  |  |
| Barcode Generator | `barcode-generator` | Code 128, EAN-13, UPC-A, EAN-8 and Code 39 (also in business) | MISSING |  |  |
| BMI Calculator | `bmi-calculator` | Body mass index and the healthy weight range for your height | MISSING |  |  |
| Bytes Converter | `bytes-converter` | Convert bytes units instantly | MISSING |  |  |
| CAGR Calculator | `cagr-calculator` | Compound annual growth rate between two values | MISSING |  |  |
| Calorie Calculator (TDEE) | `calorie-calculator` | Daily calories to maintain, lose or gain weight | MISSING |  |  |
| Compound Interest | `compound-interest` | Growth with contributions, year by year | MISSING |  |  |
| Contact QR Code (vCard) | `vcard-qr` | A scannable business card (also in business) | MISSING |  |  |
| Countdown | `countdown-timer` | Live countdown to (or time since) any date | MISSING |  |  |
| Countdown Timer | `timer` | Minutes-and-seconds timer with an alarm | MISSING |  |  |
| Date Difference | `date-difference` | Days, weeks and business days between dates | MISSING |  |  |
| Dice Roller & Coin Flip | `dice-roller` | Roll any dice (d4–d100) or flip a coin | MISSING |  |  |
| Discount Calculator | `discount-calculator` | Sale price, savings and stacked discounts | MISSING |  |  |
| DPI & Print Size | `dpi-calculator` | Pixels, inches and DPI for printing (also in design) | MISSING |  |  |
| Duration Calculator | `duration-calculator` | Add durations like 1h 30m + 2:20:00, convert to ISO 8601 | MISSING |  |  |
| EAN-13 Barcode | `ean-barcode` | Retail product barcodes with automatic check digit | MISSING |  |  |
| Electricity Cost Calculator | `electricity-cost-calculator` | Running cost of a device per day, month and year | MISSING |  |  |
| EMI Calculator | `emi-calculator` | Equated monthly installment for any loan | MISSING |  |  |
| Exponent & Root Calculator | `exponent-calculator` | Powers and nth roots | MISSING |  |  |
| Factorial Calculator | `factorial-calculator` | Exact n! for large numbers | MISSING |  |  |
| Fraction Calculator | `fraction-calculator` | Add, subtract, multiply and divide fractions | MISSING |  |  |
| Fuel Cost Calculator | `fuel-cost-calculator` | Trip fuel cost from distance, economy and price | MISSING |  |  |
| GCD & LCM Calculator | `gcd-lcm` | Greatest common divisor and least common multiple | MISSING |  |  |
| Inflation Calculator | `inflation-calculator` | Future cost and purchasing power over time | MISSING |  |  |
| ISO 8601 Formatter | `iso-8601-formatter` | A date in ISO 8601, RFC 2822, Unix and more | MISSING |  |  |
| Length Converter | `length-converter` | Convert length units instantly | MISSING |  |  |
| Loan Calculator | `loan-calculator` | Monthly payment, total interest and amortization | MISSING |  |  |
| Logarithm Calculator | `logarithm-calculator` | log in any base, ln and log₂ | MISSING |  |  |
| Modulo Calculator | `modulo-calculator` | Modulo vs. remainder, and the integer quotient | MISSING |  |  |
| Mortgage Calculator | `mortgage-calculator` | Monthly payment, total interest and amortization (also in business) | MISSING |  |  |
| Number Base Converter | `number-base-converter` | Binary, octal, decimal, hex and any base 2–36, any size (also in developer) | MISSING |  |  |
| Number to Words | `number-to-words` | Write any number out in English words | MISSING |  |  |
| Percentage Calculator | `percentage-calculator` | Percent of, what percent, change and difference | MISSING |  |  |
| Percentage Change | `percentage-change` | Increase or decrease between two values | MISSING |  |  |
| Pomodoro Timer | `pomodoro-timer` | Focus and break rounds (25/5/15) with sound | MISSING |  |  |
| Prime Number Checker | `prime-checker` | Is it prime? Prime factorization and the next prime | MISSING |  |  |
| Proportion Calculator | `proportion-calculator` | Solve a : b = c : x and simplify ratios | MISSING |  |  |
| QR Code Scanner | `qr-scanner` | Read QR codes from images, screenshots or your camera | MISSING |  |  |
| Quadratic Equation Solver | `quadratic-solver` | Real and complex roots of ax² + bx + c | MISSING |  |  |
| Random Color Generator | `random-color` | Random colors with HEX, RGB and HSL | MISSING |  |  |
| Random Name Generator | `random-name` | Made-up names and usernames for testing | MISSING |  |  |
| Random Number Generator | `random-number` | Secure random numbers in any range, unique or sorted | MISSING |  |  |
| Random Picker | `random-picker` | Pick winners or shuffle a list fairly | MISSING |  |  |
| Ratio Calculator | `ratio-calculator` | Simplify ratios and solve a : b = c : x | MISSING |  |  |
| Relative Time | `relative-time` | “3 days ago” or “in 2 hours” for any date | MISSING |  |  |
| Resolution Calculator | `resolution-calculator` | Megapixels, aspect ratio and pixel density | MISSING |  |  |
| Roman Numeral Converter | `roman-numerals` | Numbers to Roman numerals and back (1–3999) | MISSING |  |  |
| Rule of 72 | `rule-of-72` | Years for an investment to double | MISSING |  |  |
| Running Pace Calculator | `pace-calculator` | Pace, speed and race-time predictions | MISSING |  |  |
| Savings Goal Calculator | `savings-goal` | How long until you reach a savings target | MISSING |  |  |
| Scientific Calculator | `scientific-calculator` | Trigonometry, logs, powers, factorials and history | MISSING |  |  |
| Scientific Calculator Pro | `scientific-calculator-pro` | Full scientific calculator: trig, logs, powers, roots, factorials, nCr, memory and history | MISSING |  |  |
| Simple Interest | `simple-interest` | Interest on a principal without compounding (also in business) | MISSING |  |  |
| SIP Calculator | `sip-calculator` | Future value of a monthly investment plan | MISSING |  |  |
| Speed Converter | `speed-converter` | Convert speed units instantly | MISSING |  |  |
| Split Bill Calculator | `split-bill` | Split a bill and tip between people | MISSING |  |  |
| Stopwatch | `stopwatch` | Precise stopwatch with lap times | MISSING |  |  |
| Temperature Converter | `temperature-converter` | Convert temperature units instantly | MISSING |  |  |
| Time Calculator | `time-calculator` | Add and subtract hours, minutes and seconds | MISSING |  |  |
| Time Zone Converter | `timezone-converter` | Compare a moment across time zones | MISSING |  |  |
| Tip Calculator | `tip-calculator` | Tip and split the bill | MISSING |  |  |
| Unit Converter | `unit-converter` | Length, mass, temperature, data, speed and more | MISSING |  |  |
| Unit Price Comparison | `unit-price` | Which pack is better value per gram, ml or piece | MISSING |  |  |
| Unix Timestamp | `unix-timestamp` | Current epoch time and conversions (also in developer) | MISSING |  |  |
| UPC-A Barcode | `upc-barcode` | US/Canada retail barcodes | MISSING |  |  |
| VAT / GST / Sales Tax | `vat-calculator` | Add or remove tax from a price (also in business) | MISSING |  |  |
| Volume Converter | `volume-converter` | Convert volume units instantly | MISSING |  |  |
| Week Number | `week-number` | ISO week number, day of year and week date ranges | MISSING |  |  |
| Weight Converter | `weight-converter` | Convert weight units instantly | MISSING |  |  |
| Weighted Average | `weighted-average` | Average where each value has a weight | MISSING |  |  |
| Wi-Fi QR Code | `wifi-qr` | Let guests join your Wi-Fi by scanning | MISSING |  |  |
| Working Days Calculator | `working-days` | Business days between dates, skipping weekends and holidays | MISSING |  |  |
| World Clock | `world-clock` | Current time across cities and time zones | MISSING |  |  |
| QR Code Generator | `qr-generator` | Links, text, Wi-Fi, contacts and more, PNG or SVG (also in business, social) | COVERED | `qr-code-generator` |  |

## Developer (91)

| JellyKit tool | JellyKit slug | What it does | Status | Our tool | Note |
|---|---|---|---|---|---|
| ASCII Table | `ascii-table` | All 128 ASCII characters with decimal, hex, octal and binary | MISSING |  |  |
| Axios Code Generator | `axios-generator` | Axios request code for any request | MISSING |  |  |
| Base32 Encode / Decode | `base32-encoder` | RFC 4648 Base32 (used by TOTP secrets) | MISSING |  |  |
| Browser Info | `browser-info` | Screen, features and capabilities of this browser | MISSING |  |  |
| chmod Calculator | `chmod-calculator` | Unix permissions: checkboxes, octal, symbolic and umask | MISSING |  |  |
| Code to Image | `code-to-image` | Beautiful highlighted code screenshots for slides and posts (also in design, social) | MISSING |  |  |
| Conventional Commit Builder | `conventional-commit` | Well-formed commit messages with type, scope and breaking changes | MISSING |  |  |
| CSS Playground | `css-playground` | Try CSS against live HTML (also in design) | MISSING |  |  |
| CSV to SQL INSERT | `csv-to-sql` | INSERT statements (and CREATE TABLE) from CSV (also in data) | MISSING |  |  |
| cURL Converter | `curl-converter` | Turn a cURL command into fetch, Axios, Python, Go or PHP | MISSING |  |  |
| cURL Generator | `curl-generator` | Build a cURL command from a request form | MISSING |  |  |
| fetch() Code Generator | `fetch-generator` | JavaScript fetch code for any request | MISSING |  |  |
| Git Branch Name Generator | `git-branch-name` | Clean branch names from a ticket and description | MISSING |  |  |
| Git Command Reference | `git-commands` | Everyday git commands, with undo recipes | MISSING |  |  |
| GitHub URL Parser | `github-url-parser` | Owner, repo, branch and path, plus raw, clone and ZIP links | MISSING |  |  |
| Gitignore Generator | `gitignore-generator` | Combine templates for Node, Python, Go, Rust, Next.js, IDEs and OSes | MISSING |  |  |
| Hash Generator | `hash-generator` | SHA-1, SHA-256, SHA-384, SHA-512 and HMAC (also in security) | MISSING |  |  |
| Hex Decoder | `hex-decoder` | Hexadecimal bytes back to text | MISSING |  |  |
| Hex Encoder | `hex-encoder` | Text to hexadecimal UTF-8 bytes | MISSING |  |  |
| HTML Decoder | `html-decode` | Turn &amp; and &#x27; back into characters | MISSING |  |  |
| HTML Encoder | `html-entities` | Escape text as HTML entities | MISSING |  |  |
| HTML Minifier | `html-minifier` | Remove whitespace and comments from HTML | MISSING |  |  |
| HTTP Client | `http-client` | Send GET, POST, PUT, PATCH and DELETE requests from your browser | MISSING |  |  |
| HTTP Headers Reference | `http-headers-reference` | What every common request and response header does | MISSING |  |  |
| HTTP Status Codes | `http-status` | Every status code with meaning and usage | MISSING |  |  |
| HTTPie Command Generator | `httpie-generator` | HTTPie commands for any request | MISSING |  |  |
| IP Address Converter | `ip-converter` | IPv4 as integer, hex, binary and IPv4-mapped IPv6 | MISSING |  |  |
| IP Range to CIDR | `ip-range-to-cidr` | The smallest set of CIDR blocks covering a range | MISSING |  |  |
| IPv6 Calculator | `ipv6-calculator` | Compress, expand and analyse IPv6 addresses and prefixes | MISSING |  |  |
| JavaScript Playground | `javascript-playground` | Run JavaScript with a console, no network access | MISSING |  |  |
| JSON Escape | `json-escape` | Turn text into a JSON string literal (also in data) | MISSING |  |  |
| JSON Flatten | `json-flatten` | Nested objects to dot-path keys (also in data) | MISSING |  |  |
| JSON Sort Keys | `json-sort-keys` | Alphabetize keys at every level (also in data) | MISSING |  |  |
| JSON to SQL INSERT | `json-to-sql` | INSERT statements from an array of JSON objects (also in data) | MISSING |  |  |
| JSON to TypeScript | `json-to-typescript` | Generate interfaces from a JSON sample (also in data) | MISSING |  |  |
| JSON Unescape | `json-unescape` | Turn a JSON string literal back into text (also in data) | MISSING |  |  |
| JSON Unflatten | `json-unflatten` | Dot-path keys back to nested JSON (also in data) | MISSING |  |  |
| JSONPath Tester | `json-path` | Query JSON with $.store.book[*].title and filters (also in data) | MISSING |  |  |
| JWT Generator / Signer | `jwt-generator` | Sign JWTs with HS256, RS256, PS256, ES256 or EdDSA (also in security) | MISSING |  |  |
| Keyboard Inspector | `keyboard-tester` | See key, code and modifiers for any keypress, plus app shortcuts | MISSING |  |  |
| MIME Type Lookup | `mime-lookup` | Find the MIME type for an extension, or the reverse (also in files) | MISSING |  |  |
| Mock CSV Generator | `mock-csv` | Synthetic CSV datasets from a schema (also in data) | MISSING |  |  |
| Morse Code Translator | `morse-code` | Text ⇄ Morse code | MISSING |  |  |
| Query String Builder | `query-string-builder` | Build properly encoded ?key=value strings | MISSING |  |  |
| Regex Escape | `regex-escape` | Escape special characters so text matches literally | MISSING |  |  |
| Regex Match Extractor | `regex-match-extractor` | Pull every match or capture group into a list | MISSING |  |  |
| Regex Patterns | `regex-library` | Ready-made patterns for emails, URLs, dates and more | MISSING |  |  |
| Regex Splitter | `regex-splitter` | Split text on a regular expression | MISSING |  |  |
| ROT13 | `rot13` | The classic letter-rotation cipher | MISSING |  |  |
| SemVer Calculator | `semver-calculator` | Parse, compare and bump versions; check npm ranges | MISSING |  |  |
| SemVer Parser | `semver-parser` | Major, minor, patch, pre-release and build parts | MISSING |  |  |
| SQL IN Clause Generator | `sql-in-clause` | Turn a list of values into IN (…) | MISSING |  |  |
| SQL INSERT Generator | `sql-insert-generator` | Batch INSERTs for PostgreSQL, MySQL, SQLite and SQL Server | MISSING |  |  |
| SQL Minifier | `sql-minifier` | Collapse SQL onto a single line | MISSING |  |  |
| Subnet / CIDR Calculator | `subnet-calculator` | Network, broadcast, host range and mask for any IPv4 CIDR | MISSING |  |  |
| Subnet Splitter | `cidr-splitter` | Divide a network into equal smaller subnets | MISSING |  |  |
| Text ⇄ ASCII Codes | `ascii-converter` | Characters to decimal byte values and back | MISSING |  |  |
| Text ⇄ Binary | `binary-converter` | Text to 8-bit binary and back | MISSING |  |  |
| Text ⇄ Octal | `octal-converter` | Characters to octal byte values | MISSING |  |  |
| Text ⇄ Unicode Code Points | `code-point-converter` | U+0041 notation for every character | MISSING |  |  |
| Timestamp Converter | `timestamp-converter` | Unix time, ISO 8601 and time zones (also in utilities) | MISSING |  |  |
| Unicode Escape Converter | `unicode-converter` | Text ⇄ \u escapes, code points and back | MISSING |  |  |
| URL Cleaner | `url-cleaner` | Strip utm_, fbclid, gclid and other tracking from links (also in security, social) | MISSING |  |  |
| URL Parser | `url-parser` | Break a URL into protocol, host, path, query and fragment | MISSING |  |  |
| User-Agent Inspector | `user-agent` | Parse browser, engine, OS and device from a UA string | MISSING |  |  |
| UTM Cleaner | `utm-cleaner` | Remove UTM campaign parameters from a link | MISSING |  |  |
| UTM Link Builder | `utm-builder` | Campaign URLs with utm_source, medium and campaign (also in business, social) | MISSING |  |  |
| XML Formatter | `xml-formatter` | Pretty-print, minify and validate XML | MISSING |  |  |
| XML Validator | `xml-validator` | Check that XML is well-formed | MISSING |  |  |
| Base64 Decoder | `base64-decode` | Decode Base64 back to text or a file | COVERED | `base64-encoder-decoder` |  |
| Base64 Encoder | `base64` | Encode text or files as Base64 and data URLs (also in security) | COVERED | `base64-encoder-decoder` |  |
| Cron Expression Helper | `cron-helper` | Explain cron schedules and preview next runs | COVERED | `cron-parser` |  |
| CSS Formatter | `css-formatter` | Beautify CSS rules and media queries (also in design) | COVERED | `css-beautifier` |  |
| CSS Minifier | `css-minifier` | Smaller CSS with strings and comments handled safely | COVERED | `css-minifier` |  |
| Diff Checker | `diff-checker` | Compare text, JSON or code side by side | COVERED | `diff-checker` |  |
| HTML / CSS / JS Playground | `html-playground` | Write code and see it run in a locked-down sandbox | PARTIAL | `html-viewer` | HTML viewer, no CSS/JS playground |
| HTML Formatter | `html-formatter` | Beautify HTML with consistent indentation | COVERED | `html-formatter` |  |
| JSON Minifier | `json-minifier` | Remove whitespace and see the size saved (also in data) | COVERED | `json-formatter` | Minify mode of JSON Formatter |
| JWT Decoder | `jwt-decoder` | Decode header and claims, verify HMAC signatures (also in security) | COVERED | `jwt-debugger` |  |
| Mock Data Generator | `mock-data-generator` | Synthetic users, orders and more, JSON, CSV, SQL or TypeScript (also in data) | PARTIAL | `api-mock-generator` | API mock payloads only |
| Mock JSON Generator | `mock-json` | Synthetic JSON records from a schema | PARTIAL | `api-mock-generator` | API mock payloads only |
| Nano ID Generator | `nanoid-generator` | Short, URL-safe random IDs with custom alphabets | COVERED | `uuid-generator` | NanoID mode |
| Query String Parser | `query-string-parser` | See every parameter in a URL, decoded | COVERED | `query-string-parser` |  |
| Regex Tester | `regex-tester` | Live matching, capture groups and replace | COVERED | `regex-tester` |  |
| SQL Formatter | `sql-formatter` | Format and highlight SQL for many dialects | COVERED | `sql-formatter` | also SQL Query Formatter |
| Unicode Character Inspector | `unicode-inspector` | Code point, UTF-8/16 bytes and type of every character (also in text) | COVERED | `unicode-text-inspector` | also Unicode Security Inspector |
| URL Decoder | `url-decoder` | Decode percent-encoded URLs and parameters | COVERED | `url-encoder-decoder` |  |
| URL Encoder | `url-encoder` | Percent-encode text and parse query strings | COVERED | `url-encoder-decoder` |  |
| UUID Generator | `uuid-generator` | Generate UUID v4 and time-ordered v7 IDs (also in security) | COVERED | `uuid-generator` | also UUID v7 Batch Generator |
| YAML Formatter | `yaml-formatter` | Validate and format YAML, convert to JSON | COVERED | `yaml-formatter` |  |
| YAML ⇄ JSON | `yaml-json` | Convert between YAML and JSON both ways (also in data) | COVERED | `yaml-to-json-converter` |  |

## Data (25)

| JellyKit tool | JellyKit slug | What it does | Status | Our tool | Note |
|---|---|---|---|---|---|
| Column Merger | `csv-merge-columns` | Join columns into one with a separator | MISSING |  |  |
| Column Splitter | `csv-split-column` | Split one column into several by a delimiter | MISSING |  |  |
| CSV Analyzer | `csv-analyzer` | Column types, statistics, distributions and outliers | MISSING |  |  |
| CSV Charts | `csv-chart` | Bar, line, histogram, scatter and pie charts | MISSING |  |  |
| CSV Cleaner | `csv-cleaner` | Trim, dedupe, rename, split and convert columns | MISSING |  |  |
| CSV Delimiter Converter | `csv-delimiter-converter` | Switch between comma, semicolon, tab and pipe | MISSING |  |  |
| CSV Formatter | `csv-formatter` | Normalize quoting, trim cells and fix line endings | MISSING |  |  |
| CSV Studio | `csv-studio` | Explore, profile, clean, chart and export tabular data | MISSING |  |  |
| CSV to TSV | `csv-to-tsv` | Comma-separated to tab-separated | MISSING |  |  |
| CSV Validator | `csv-validator` | Find ragged rows, duplicate headers and parse errors | MISSING |  |  |
| Duplicate Row Finder | `csv-duplicates` | Count and remove exact duplicate rows | MISSING |  |  |
| JSON Schema Generator | `json-schema` | Infer a JSON Schema from sample data (also in developer) | MISSING |  |  |
| JSON Studio | `json-studio` | Format, validate, explore and convert JSON (also in developer) | MISSING |  |  |
| Missing Value Analyzer | `csv-missing` | Find empty cells per column at a glance | MISSING |  |  |
| Percentile Calculator | `percentile-calculator` | Quartiles, IQR and P10–P99 | MISSING |  |  |
| Sort & Filter Data | `csv-sort-filter` | Sort by any column and filter rows instantly | MISSING |  |  |
| Standard Deviation Calculator | `standard-deviation` | Sample and population standard deviation and variance | MISSING |  |  |
| Statistics Calculator | `statistics-calculator` | Mean, median, mode, standard deviation, percentiles and outliers (also in utilities) | MISSING |  |  |
| TSV to CSV | `tsv-to-csv` | Tab-separated to comma-separated, with correct quoting | MISSING |  |  |
| CSV to JSON | `csv-to-json` | Turn CSV rows into a JSON array of objects | COVERED | `csv-to-json-converter` |  |
| JSON Diff | `json-diff` | Compare two JSON documents, key order ignored (also in developer) | COVERED | `json-compare` |  |
| JSON Formatter | `json-formatter` | Beautify or minify JSON with your indentation (also in developer) | COVERED | `json-formatter` |  |
| JSON to CSV | `json-to-csv` | Flatten JSON arrays into a spreadsheet | COVERED | `json-to-csv-converter` |  |
| JSON Validator | `json-validator` | Find syntax errors with exact line and column (also in developer) | COVERED | `json-formatter` | validation is built into JSON Formatter |
| JSON Viewer | `json-viewer` | Collapsible tree view for large documents (also in developer) | PARTIAL | `json-formatter` | tree inspector exists; no standalone viewer page |

## Security (20)

| JellyKit tool | JellyKit slug | What it does | Status | Our tool | Note |
|---|---|---|---|---|---|
| 2FA Code Generator (TOTP) | `totp-generator` | Live authenticator codes from a secret or otpauth:// link, plus setup QR codes (also in developer) | MISSING |  |  |
| Decrypt File | `decrypt-file` | Open a .enc file encrypted with Encrypt File (also in files) | MISSING |  |  |
| Encrypt File | `encrypt-file` | Lock any file with a password (AES-256-GCM) (also in files) | MISSING |  |  |
| File Hash / Checksum | `file-hash` | SHA-256, SHA-384, SHA-512 and SHA-1 of any file, verify downloads (also in developer, files) | MISSING |  |  |
| Key Pair Generator | `key-pair-generator` | Ed25519, RSA and ECDSA keys as OpenSSH, PEM and JWK (also in developer) | MISSING |  |  |
| Passphrase Generator | `passphrase-generator` | Memorable multi-word passphrases | MISSING |  |  |
| PIN Generator | `pin-generator` | Random numeric PINs | MISSING |  |  |
| Random Base64 / Key Generator | `random-base64` | Secure random bytes as hex, Base64 and Base64URL | MISSING |  |  |
| Random Hex Generator | `random-hex` | Secure random hexadecimal strings | MISSING |  |  |
| Random String Generator | `random-string` | Random strings from any character set (also in developer) | MISSING |  |  |
| RSA Key Generator | `rsa-key-generator` | 2048–4096-bit RSA keys in PEM (SPKI / PKCS#8) (also in developer) | MISSING |  |  |
| SSH Key Generator | `ssh-key-generator` | id_ed25519 / id_rsa key pairs ready for ~/.ssh and GitHub (also in developer) | MISSING |  |  |
| Text Redactor | `text-redactor` | Black out emails, phone numbers, cards and names (also in text) | MISSING |  |  |
| Decrypt Text | `decrypt-text` | Read a message encrypted with Encrypt Text (also in text) | COVERED | `text-encryptor` |  |
| Encrypt Text | `encrypt-text` | Turn a message into password-protected Base64 (also in text) | COVERED | `text-encryptor` |  |
| EXIF Remover | `exif-remover` | Remove location and camera data from photos | COVERED | `exif-stripper` |  |
| EXIF Viewer | `exif-viewer` | See exactly what your photos reveal | PARTIAL | `exif-stripper` | shows a summary, no full viewer |
| Password Generator | `password-generator` | Strong random passwords with entropy estimate | COVERED | `password-generator` |  |
| Secret Key Generator | `secret-generator` | 256-bit keys as hex, Base64 or Base64URL (also in developer) | COVERED | `token-generator` |  |
| Token Inspector | `jwt-inspect` | Check a JWT’s claims and expiry before using it | COVERED | `jwt-debugger` |  |

## Design (33)

| JellyKit tool | JellyKit slug | What it does | Status | Our tool | Note |
|---|---|---|---|---|---|
| 8px Grid Calculator | `grid-calculator` | Snap sizes to an 8-point (or any) grid (also in developer, utilities) | MISSING |  |  |
| Background Generator | `background-generator` | Wallpapers: mesh, gradients, noise and patterns at any size (also in images) | MISSING |  |  |
| Border Radius | `border-radius` | Per-corner border-radius CSS | MISSING |  |  |
| Color Blindness Simulator | `color-blindness-simulator` | See images and palettes as people with color vision deficiencies do (also in images) | MISSING |  |  |
| Color Picker | `color-tools` | Pick and convert HEX, RGB, HSL, HSV and OKLCH (also in developer) | MISSING |  |  |
| Contrast Checker | `contrast-checker` | WCAG 2 contrast ratio for text and UI (also in developer) | MISSING |  |  |
| CSS Blob Generator | `css-blob-generator` | Organic blob shapes with pure border-radius | MISSING |  |  |
| CSS Button Generator | `css-button-generator` | Solid, outline, soft and neo-brutal buttons with hover states | MISSING |  |  |
| CSS clamp() Generator | `clamp-generator` | Fluid font sizes and spacing between two viewport widths (also in developer) | MISSING |  |  |
| CSS Noise Generator | `css-noise-generator` | Grain texture as a tiny inline SVG | MISSING |  |  |
| CSS Pattern Generator | `css-pattern-generator` | Patterns you can copy as pure CSS backgrounds (also in images) | MISSING |  |  |
| Font Pairing | `font-pairing` | Try heading and body font combinations | MISSING |  |  |
| Font Preview | `font-inspector` | Preview local font files and type specimens | MISSING |  |  |
| Glassmorphism Generator | `glassmorphism-generator` | Frosted-glass cards with backdrop blur | MISSING |  |  |
| Golden Ratio Calculator | `golden-ratio` | Split a size by φ and build a golden type scale (also in developer, utilities) | MISSING |  |  |
| Gradient Generator | `gradient-generator` | Linear, radial and conic CSS gradients | MISSING |  |  |
| Mesh Gradient Generator | `mesh-gradient-generator` | Soft, blended multi-color gradients (also in images) | MISSING |  |  |
| Neo-Brutalism Generator | `neo-brutalism-generator` | Thick borders, hard shadows and tactile states | MISSING |  |  |
| Neumorphism Generator | `neumorphism-generator` | Soft UI surfaces: flat, concave, convex, pressed | MISSING |  |  |
| Noise Texture Generator | `noise-texture-generator` | Grainy textures as PNG (also in images) | MISSING |  |  |
| Palette Generator | `palette-generator` | Harmonies, shades, tints and full scales | MISSING |  |  |
| Pattern Generator | `pattern-generator` | Dots, grids, stripes, waves, checks and geometric patterns (also in images) | MISSING |  |  |
| px ⇄ rem / em Converter | `px-to-rem` | Pixels to rem and em (and back) for any root size (also in developer, utilities) | MISSING |  |  |
| Responsive Font Calculator | `responsive-font-calculator` | Font size that scales with the viewport, as clamp() | MISSING |  |  |
| Shadow Generator | `css-shadow` | Layered CSS box-shadows with live preview | MISSING |  |  |
| Spacing Calculator | `spacing-calculator` | px ⇄ rem and spacing scales as CSS tokens | MISSING |  |  |
| SVG Inspector | `svg-inspector` | viewBox, dimensions, elements and safety report | MISSING |  |  |
| SVG Optimizer | `svg-optimizer` | Minify SVG and strip editor metadata | MISSING |  |  |
| SVG to PNG | `svg-to-png` | Rasterize SVG at any size (also in images) | MISSING |  |  |
| SVG Viewer | `svg-tools` | Preview and inspect SVG safely | MISSING |  |  |
| Text Shadow Generator | `text-shadow-generator` | Layered, 3D and neo-brutal text shadows | MISSING |  |  |
| Type Scale | `type-scale` | Modular typographic scale as CSS | MISSING |  |  |
| Viewport Unit Calculator | `viewport-calculator` | vw, vh, vmin and vmax to pixels (also in developer, utilities) | MISSING |  |  |

## Business (23)

| JellyKit tool | JellyKit slug | What it does | Status | Our tool | Note |
|---|---|---|---|---|---|
| Break-even Calculator | `break-even-calculator` | Units and revenue needed to cover costs | MISSING |  |  |
| Commission Calculator | `commission-calculator` | Sales commission and total earnings | MISSING |  |  |
| Conversion Rate Calculator | `conversion-rate` | Conversions as a share of visitors | MISSING |  |  |
| CPC Calculator | `cpc-calculator` | Cost per click | MISSING |  |  |
| CPM Calculator | `cpm-calculator` | Cost per thousand impressions | MISSING |  |  |
| Credit Note | `credit-note` | Credit notes for refunds and invoice corrections | MISSING |  |  |
| CTR Calculator | `ctr-calculator` | Click-through rate from impressions and clicks | MISSING |  |  |
| Expense Report | `expense-report` | Itemized expenses for reimbursement | MISSING |  |  |
| Freelance Rate Calculator | `freelance-rate-calculator` | Hourly and day rate from your income goal, costs and tax (also in utilities) | MISSING |  |  |
| Hourly ↔ Annual Salary | `salary-calculator` | Convert between hourly, weekly, monthly and yearly pay (also in utilities) | MISSING |  |  |
| Invoice Generator | `invoice-generator` | Professional invoices with line items, tax and discounts, saved as PDF | MISSING |  |  |
| Markup Calculator | `markup-calculator` | Selling price from cost and markup | MISSING |  |  |
| Packing Slip | `packing-slip` | Shipment contents without prices | MISSING |  |  |
| Profit Margin Calculator | `profit-margin` | Margin, markup and profit from cost and price | MISSING |  |  |
| Proforma Invoice | `proforma-invoice` | A preliminary invoice for quotes and customs | MISSING |  |  |
| Purchase Order Generator | `purchase-order` | Purchase orders to send to suppliers | MISSING |  |  |
| Quote / Estimate Generator | `quote-generator` | Price quotes with validity dates | MISSING |  |  |
| Receipt Generator | `receipt-generator` | Payment receipts as printable PDFs | MISSING |  |  |
| Revenue Calculator | `revenue-calculator` | Revenue now and projected with monthly growth | MISSING |  |  |
| ROAS Calculator | `roas-calculator` | Return on ad spend | MISSING |  |  |
| ROI Calculator | `roi-calculator` | Return on investment, with annualized return (also in utilities) | MISSING |  |  |
| Simple Bill Generator | `bill-generator` | A quick bill for a customer | MISSING |  |  |
| Timesheet to Invoice | `invoice-hours` | Turn hours × rate into an invoice | MISSING |  |  |

## Social (17)

| JellyKit tool | JellyKit slug | What it does | Status | Our tool | Note |
|---|---|---|---|---|---|
| Caption Formatter | `caption-formatter` | Instagram-safe line breaks and tidy hashtags | MISSING |  |  |
| Hashtag Formatter | `hashtag-formatter` | Turn words into clean, unique #CamelCase hashtags | MISSING |  |  |
| Instagram Post (1080×1080) | `instagram-post-image` | Square posts | MISSING |  |  |
| Instagram Story (1080×1920) | `instagram-story-image` | Stories and Reels covers with safe areas | MISSING |  |  |
| Line Break Formatter | `line-break-formatter` | Keep blank lines in Instagram and LinkedIn posts | MISSING |  |  |
| LinkedIn Banner (1584×396) | `linkedin-banner-image` | Profile background banner | MISSING |  |  |
| LinkedIn Post (1200×627) | `linkedin-post-image` | Feed images and article covers | MISSING |  |  |
| Open Graph Image (1200×630) | `og-image-maker` | Link-preview images for websites and blogs (also in developer) | MISSING |  |  |
| Profile Picture Maker | `profile-picture-maker` | Square or round avatars from any photo | MISSING |  |  |
| Social Character Counter | `social-character-counter` | Live limits for X, Instagram, LinkedIn, TikTok, YouTube, SEO and SMS | MISSING |  |  |
| Social Image Maker | `social-image-maker` | Post images for every platform, photo, background, headline | MISSING |  |  |
| Social Image Resizer | `social-image-resizer` | Fit a photo to any platform size with safe areas | MISSING |  |  |
| Thread Splitter | `thread-splitter` | Split long text into numbered posts for X, Threads, Bluesky or Mastodon | MISSING |  |  |
| X / Twitter Header (1500×500) | `x-header-image` | Profile header with avatar overlap guide | MISSING |  |  |
| X / Twitter Post Image (1600×900) | `x-post-image` | In-feed images that don’t get cropped | MISSING |  |  |
| YouTube Banner (2560×1440) | `youtube-banner-image` | Channel art with the TV/desktop/mobile safe area | MISSING |  |  |
| YouTube Thumbnail (1280×720) | `youtube-thumbnail-image` | Bold thumbnails with big readable text | MISSING |  |  |

## Files (12)

| JellyKit tool | JellyKit slug | What it does | Status | Our tool | Note |
|---|---|---|---|---|---|
| Archive Browser | `zip-browser` | Look inside ZIP files without extracting | MISSING |  |  |
| Batch Image Processor | `batch-images` | Resize, convert and compress many images to a ZIP (also in images) | MISSING |  |  |
| Batch Rename | `batch-rename` | Rename many files with patterns, then download as ZIP | MISSING |  |  |
| Duplicate File Finder | `duplicate-files` | Find identical files by content hash | MISSING |  |  |
| File Compare | `file-compare` | Check whether two files are byte-for-byte identical | MISSING |  |  |
| File Inspector | `file-inspector` | Type, signature, metadata and hex for any file (also in security) | MISSING |  |  |
| File Size Analyzer | `file-size-analyzer` | See what takes up space in a folder | MISSING |  |  |
| File Type Detector | `file-type-detector` | Identify a file by its contents, not its name | MISSING |  |  |
| Folder Overview | `folder-inspector` | Count files by type across a dropped folder | MISSING |  |  |
| Hex Viewer | `hex-viewer` | Raw bytes of any file in hex and ASCII, with search and an inspector (also in developer) | MISSING |  |  |
| ZIP Creator | `zip-create` | Bundle files and folders into a ZIP | MISSING |  |  |
| ZIP Extractor | `zip-tool` | Browse a ZIP and extract selected files | MISSING |  |  |

## Images (86)

| JellyKit tool | JellyKit slug | What it does | Status | Our tool | Note |
|---|---|---|---|---|---|
| Add Border & Frame | `image-border` | Borders, padding, shadows and a background around photos | MISSING |  |  |
| Add Caption to Image | `add-caption` | A clean caption bar above or below an image (also in social) | MISSING |  |  |
| Add Text to Image | `add-text-to-image` | Place text with outline, font and position on a photo | MISSING |  |  |
| App Icon Generator | `app-icon-generator` | Every iOS and Android launcher icon size from one image (also in developer) | MISSING |  |  |
| AVIF to JPG | `avif-to-jpg` | Convert AVIF images to JPG, one or many | MISSING |  |  |
| AVIF to PNG | `avif-to-png` | Convert AVIF images to PNG, one or many | MISSING |  |  |
| Batch Compressor | `batch-compress` | Compress a whole folder of images | MISSING |  |  |
| Batch Converter | `batch-convert` | Convert many images to one format | MISSING |  |  |
| Batch Crop to Ratio | `batch-crop` | Crop many images to 1:1, 4:5, 16:9 and more | MISSING |  |  |
| Batch Resize | `batch-resize` | Resize dozens of images at once | MISSING |  |  |
| Batch Rotate | `batch-rotate` | Rotate or flip many images at once | MISSING |  |  |
| Black & White Threshold | `threshold-image` | Pure black and white, adjustable cutoff | MISSING |  |  |
| Blur & Redact | `image-redact` | Hide faces, names and numbers before sharing (also in security) | MISSING |  |  |
| Blur Image | `blur-image` | Blur a whole image (for backgrounds) | MISSING |  |  |
| BMP to PNG | `bmp-to-png` | Convert BMP images to PNG, one or many | MISSING |  |  |
| Browser Mockup | `browser-mockup` | Put a screenshot in a browser window | MISSING |  |  |
| Circle Crop | `circle-crop` | Crop to a circle, for avatars and profile photos | MISSING |  |  |
| Color Blindness Check (Image) | `image-color-blindness` | Preview a screenshot or chart under four types of color blindness | MISSING |  |  |
| Colorize Image | `colorize-image` | Tint a whole image with one color | MISSING |  |  |
| Contact Sheet | `contact-sheet` | Lay out many images in a captioned grid (also in files) | MISSING |  |  |
| Duotone Effect | `duotone-generator` | Map shadows and highlights to two colors | MISSING |  |  |
| Edge Detection | `edge-detection` | Sobel edges: outlines of an image | MISSING |  |  |
| Emboss Effect | `emboss-image` | Raised relief look | MISSING |  |  |
| Film Grain | `film-grain` | Add analog grain and noise | MISSING |  |  |
| Gamma Correction | `gamma-correction` | Brighten or darken midtones | MISSING |  |  |
| GIF Maker | `gif-maker` | Animated GIFs from a sequence of images (also in media) | MISSING |  |  |
| GIF to PNG | `gif-to-png` | Convert GIF images to PNG, one or many | MISSING |  |  |
| Grayscale Image | `grayscale-image` | Convert a photo to black and white | MISSING |  |  |
| Green Screen Remover | `green-screen-remover` | Chroma-key green or blue backgrounds with spill suppression | MISSING |  |  |
| Halftone Generator | `halftone-generator` | Comic-style dot screens | MISSING |  |  |
| Hue Shift | `hue-shift` | Rotate every color around the color wheel | MISSING |  |  |
| Image Combiner | `image-combine` | Join images side by side or stacked | MISSING |  |  |
| Image Compare | `image-compare` | Compare two images with a slider or difference view | MISSING |  |  |
| Image Converter | `image-convert` | Convert between PNG, JPEG, WebP and AVIF | MISSING |  |  |
| Image Cropper | `image-crop` | Crop to any aspect ratio, then export | MISSING |  |  |
| Image Dimensions | `image-dimensions` | Width, height, aspect ratio and megapixels | MISSING |  |  |
| Image Effects | `image-effects` | 21 effects: duotone, halftone, sketch, emboss, edges, posterize and more | MISSING |  |  |
| Image Filters | `image-filters` | Apply film looks like Noir, Warm and Matte | MISSING |  |  |
| Image Flipper | `image-flip` | Mirror an image horizontally or vertically | MISSING |  |  |
| Image Rotator | `image-rotate` | Rotate, flip and straighten images | MISSING |  |  |
| Image Splitter | `image-split` | Cut an image into a grid of tiles | MISSING |  |  |
| Image to ASCII Art | `image-to-ascii` | Text art from an image, plain, Unicode blocks or coloured HTML (also in text) | MISSING |  |  |
| Image to ICO | `image-to-ico` | Convert PNG, JPG or SVG to a multi-size .ico file | MISSING |  |  |
| Image Viewer | `image-viewer` | Zoom, pan and flip through images with the keyboard | MISSING |  |  |
| Image Watermark | `image-watermark` | Stamp text across one or many images | MISSING |  |  |
| Invert Colors | `invert-image` | Negative of an image | MISSING |  |  |
| JPG to PNG | `jpg-to-png` | Convert JPG images to PNG, one or many | MISSING |  |  |
| JPG to WebP | `jpg-to-webp` | Convert JPG images to WebP, one or many | MISSING |  |  |
| Laptop Mockup | `laptop-mockup` | Screenshot on a laptop screen | MISSING |  |  |
| Letter / Emoji Favicon | `text-favicon` | A favicon from a letter, initials or an emoji (also in design) | MISSING |  |  |
| macOS Window Frame | `macos-window-frame` | Screenshot in a macOS window with traffic lights | MISSING |  |  |
| Meme Generator | `meme-generator` | Classic top and bottom text on any image (also in social) | MISSING |  |  |
| Phone Mockup | `phone-mockup` | Screenshot inside a modern phone frame | MISSING |  |  |
| Photo Editor | `photo-editor` | Crop, adjust, filter, annotate and layer photos | MISSING |  |  |
| Photo to Pencil Sketch | `photo-to-sketch` | Turn a photo into a pencil drawing | MISSING |  |  |
| Pixelate | `image-pixelate` | Pixelate selected areas of an image | MISSING |  |  |
| Pixelate Image | `pixel-art-maker` | Blocky pixel-art look for the whole image | MISSING |  |  |
| Placeholder Image Generator | `placeholder-image` | Dummy images of any size as PNG, JPG, WebP or SVG (also in design, developer) | MISSING |  |  |
| PNG to JPG | `png-to-jpg` | Convert PNG images to JPG, one or many | MISSING |  |  |
| PNG to WebP | `png-to-webp` | Convert PNG images to WebP, one or many | MISSING |  |  |
| Posterize Image | `posterize-image` | Reduce to a few color levels | MISSING |  |  |
| Remove Solid Background | `remove-background` | Make plain or white backgrounds transparent, logos, products, signatures | MISSING |  |  |
| Remove White Background | `remove-white-background` | Turn white pixels transparent, including inside letters | MISSING |  |  |
| Rotate, Flip & Crop (Batch) | `image-transform` | Rotate, flip, crop to a ratio and frame, one image or hundreds | MISSING |  |  |
| Rounded Corners | `rounded-corners` | Round the corners of any image (transparent PNG) | MISSING |  |  |
| Screenshot Studio | `screenshot-studio` | Frame screenshots with backgrounds, shadows and annotations | MISSING |  |  |
| Sepia Filter | `sepia-filter` | Warm vintage brown tones | MISSING |  |  |
| Sharpen Image | `sharpen-image` | Crisper detail | MISSING |  |  |
| Signature Extractor | `signature-extractor` | Lift a handwritten signature off paper as a transparent PNG (also in business) | MISSING |  |  |
| Solarize | `solarize-image` | Partially inverted, surreal tones | MISSING |  |  |
| Sprite Sheet Generator | `sprite-sheet-generator` | Pack icons or frames into one PNG with CSS and JSON (also in design, developer) | MISSING |  |  |
| Stitch Images (Side by Side) | `screenshot-stitch-horizontal` | Join images left to right | MISSING |  |  |
| Stitch Screenshots (Vertical) | `screenshot-stitch-vertical` | Combine screenshots into one long image | MISSING |  |  |
| Vignette | `vignette-effect` | Darken the edges to focus attention | MISSING |  |  |
| WebP to JPG | `webp-to-jpg` | Convert WebP images to JPG, one or many | MISSING |  |  |
| WebP to PNG | `webp-to-png` | Convert WebP images to PNG, one or many | MISSING |  |  |
| Windows Window Frame | `windows-window-frame` | Screenshot in a Windows-style title bar | MISSING |  |  |
| Color Extractor | `color-extractor` | Pull the dominant colors out of an image (also in design) | COVERED | `color-palette-extractor` |  |
| Favicon Generator | `favicon-generator` | favicon.ico, PNG favicons, Apple touch and PWA icons from a logo or letter (also in design, developer) | COVERED | `favicon-generator` |  |
| Image Compressor | `image-compress` | Make images smaller with a live quality preview | COVERED | `image-compressor` |  |
| Image Metadata | `image-metadata` | Inspect EXIF, camera, GPS and dimensions (also in security) | COVERED | `exif-viewer` | Security hub viewer reads EXIF, GPS, IPTC, XMP |
| Image Optimizer | `image-optimizer` | One-click WebP optimization for the web | PARTIAL | `image-compressor` | no one-click WebP preset |
| Image Resizer | `image-resize` | Resize by pixels or percentage with aspect lock | COVERED | `image-resizer` |  |
| Image to Base64 | `image-to-base64` | Encode an image as a Base64 data URI for HTML or CSS (also in developer) | COVERED | `image-to-data-uri` |  |
| Palette from Image | `image-palette` | Turn a photo into a CSS-ready palette (also in design) | COVERED | `color-palette-extractor` |  |
| Remove Metadata | `remove-metadata` | Strip EXIF and GPS data without re-encoding (also in security) | COVERED | `exif-stripper` |  |

## Pdf (62)

| JellyKit tool | JellyKit slug | What it does | Status | Our tool | Note |
|---|---|---|---|---|---|
| Add Date to PDF | `pdf-add-date` | Stamp today’s (or any) date on every page | MISSING |  |  |
| Add Margins to PDF | `pdf-margins` | Add white space around pages for binding or notes | MISSING |  |  |
| Add Page Numbers | `pdf-page-numbers` | Number pages with your choice of format and position | MISSING |  |  |
| Add Watermark | `pdf-watermark` | Stamp text diagonally across pages | MISSING |  |  |
| Bates Numbering | `pdf-bates` | Sequential legal numbering like ACME-000001 | MISSING |  |  |
| Change PDF Password | `pdf-change-password` | Replace the password or permissions of a protected PDF (also in security) | MISSING |  |  |
| Compare PDFs | `pdf-compare` | Side-by-side, overlay, blink and difference views with per-page change scores | MISSING |  |  |
| Crop PDF | `pdf-crop` | Trim page margins, with automatic white-space detection | MISSING |  |  |
| Duplicate Pages | `pdf-duplicate` | Copy pages within a document | MISSING |  |  |
| Extract Odd or Even Pages | `pdf-extract-odd-even` | Split out odd or even pages (e.g. for duplex scans) | MISSING |  |  |
| Extract PDF Images | `pdf-images` | Save the images embedded inside a PDF (also in images) | MISSING |  |  |
| Merge Front & Back Scans | `pdf-interleave` | Interleave two PDFs: front 1, back 1, front 2… | MISSING |  |  |
| PDF Annotator | `pdf-annotate` | Highlight, underline, draw and comment | MISSING |  |  |
| PDF Attachment Extractor | `pdf-attachments` | List and save files embedded inside a PDF | MISSING |  |  |
| PDF Booklet Maker | `pdf-booklet` | Impose pages for printing and folding into a booklet | MISSING |  |  |
| PDF Color Space Inspector | `pdf-color-space` | Image color spaces (RGB, CMYK, gray) and annotation types | MISSING |  |  |
| PDF Editor | `pdf-editor` | Add text, images and signatures, fill forms, organize pages and redact PDFs | MISSING |  |  |
| PDF Font Inspector | `pdf-fonts` | Which fonts are used, embedded or substituted | MISSING |  |  |
| PDF Header & Footer | `pdf-header-footer` | Add file name, dates and page numbers to the top and bottom | MISSING |  |  |
| PDF Metadata | `pdf-inspector` | View and edit title, author and document info | MISSING |  |  |
| PDF Page Counter | `pdf-page-counter` | How many pages: plus paper sizes and orientation | MISSING |  |  |
| PDF Page Size & Orientation | `pdf-page-dimensions` | Exact size, paper name, rotation and boxes for every page | MISSING |  |  |
| PDF Presentation Mode | `pdf-presentation` | Full-screen slides with keyboard navigation | MISSING |  |  |
| PDF Screenshot | `pdf-screenshot` | Capture a region of a page as a crisp PNG | MISSING |  |  |
| PDF Size Analyzer | `pdf-size-analyzer` | See what makes a PDF large: images, fonts, pages | MISSING |  |  |
| PDF Structure Inspector | `pdf-structure` | Version, pages, fonts, attachments, color spaces and annotations | MISSING |  |  |
| PDF Studio | `pdf-studio` | Organize, annotate, sign and watermark, all in one workspace | MISSING |  |  |
| PDF to WebP | `pdf-to-webp` | Render pages as WebP images (where the browser supports it) | MISSING |  |  |
| PDF Version Checker | `pdf-version` | PDF version, encryption, tagging and fast web view | MISSING |  |  |
| PDF Viewer | `pdf-viewer` | Fast, private PDF reading with zoom and search | MISSING |  |  |
| PDF Word Counter | `pdf-word-counter` | Words, characters, reading time and per-page counts | MISSING |  |  |
| Protect PDF | `pdf-protect` | Encrypt a PDF with a password (AES-256) (also in security) | MISSING |  |  |
| Redact PDF (secure) | `pdf-redact` | Black out text so it’s truly removed, search or draw, then flatten (also in security) | MISSING |  |  |
| Remove Pages by Range | `pdf-delete-blank` | Drop page ranges like 2-4, 9 | MISSING |  |  |
| Resize PDF Pages | `pdf-resize` | Scale pages to A4, Letter, A3, A5 or Legal | MISSING |  |  |
| Restrict PDF Permissions | `pdf-restrict` | Block copying, editing or printing without an open password (also in security) | MISSING |  |  |
| Reverse Pages | `pdf-reverse` | Flip the page order | MISSING |  |  |
| Sign PDF | `pdf-sign` | Draw or type a signature and place it | MISSING |  |  |
| Unlock PDF | `pdf-unlock` | Remove a PDF’s password or printing/copying restrictions (also in security) | MISSING |  |  |
| Compress PDF | `pdf-compress` | Reduce PDF file size locally | COVERED | `compress-pdf` |  |
| Delete Pages | `pdf-delete-pages` | Remove unwanted pages | COVERED | `delete-pages` |  |
| Excel to PDF | `xlsx-to-pdf` | Convert Excel spreadsheets (XLSX) and CSV files to PDF | COVERED | `excel-to-pdf` |  |
| Extract Pages | `pdf-extract` | Pick pages and save them as a new PDF | COVERED | `extract-pages` |  |
| Flatten PDF Form | `pdf-flatten` | Turn filled-in form fields into fixed page content | COVERED | `flatten-pdf` |  |
| HTML to PDF | `html-to-pdf` | Print sanitized HTML as a PDF via your browser (also in developer) | COVERED | `html-to-pdf` |  |
| Images to PDF | `images-to-pdf` | Combine images into a single PDF (also in images) | COVERED | `image-to-pdf` |  |
| Markdown to PDF | `markdown-to-pdf` | Print Markdown as a styled PDF (any language) (also in text) | COVERED | `markdown-to-pdf` |  |
| Merge PDF | `pdf-merge` | Combine multiple PDFs in any order | COVERED | `merge-pdf` |  |
| N-up PDF (Pages per Sheet) | `pdf-n-up` | Put 2, 4, 6, 9 or 16 pages on each sheet to save paper | COVERED | `n-up-pdf` |  |
| Page Organizer | `pdf-organizer` | Visual page grid for any document | COVERED | `organize-pdf` |  |
| PDF to HTML | `pdf-to-html` | Convert the text layer into simple semantic HTML | COVERED | `pdf-to-html` |  |
| PDF to Images | `pdf-to-images` | Render pages to PNG or JPEG at any DPI (also in images) | COVERED | `pdf-to-jpg` |  |
| PDF to JPG | `pdf-to-jpg` | Render pages as JPEG images | COVERED | `pdf-to-jpg` |  |
| PDF to PNG | `pdf-to-png` | Render pages as lossless PNG images | COVERED | `pdf-to-jpg` | PNG output option |
| PDF to Text | `pdf-to-text` | Extract the text layer from every page (also in text) | COVERED | `pdf-to-text` |  |
| PowerPoint to PDF | `pptx-to-pdf` | Convert PowerPoint slides (PPTX) to a PDF, one slide per page | COVERED | `powerpoint-to-pdf` |  |
| Remove PDF Metadata | `pdf-remove-metadata` | Strip author, software and XMP metadata (also in security) | COVERED | `sanitize-pdf` |  |
| Reorder Pages | `pdf-reorder` | Drag pages into a new order | COVERED | `organize-pdf` | drag to reorder |
| Rotate Pages | `pdf-rotate` | Turn individual pages or all of them | COVERED | `rotate-pages` |  |
| Split PDF | `pdf-split` | Split by ranges, every page or every N pages | COVERED | `split-pdf` |  |
| Text to PDF | `text-to-pdf` | Turn plain text into a clean, paginated PDF (also in text) | COVERED | `text-to-pdf` |  |
| Word to PDF | `docx-to-pdf` | Convert Word documents (DOCX) to PDF with selectable text | COVERED | `word-to-pdf` |  |

## Media (40)

| JellyKit tool | JellyKit slug | What it does | Status | Our tool | Note |
|---|---|---|---|---|---|
| Audio Fade In / Out | `audio-fade` | Add smooth fades to a clip | MISSING |  |  |
| Audio Inspector | `audio-inspector` | Format, duration, sample rate, tags and waveform | MISSING |  |  |
| Audio Joiner | `audio-joiner` | Merge several audio files into one, with gaps or crossfades | MISSING |  |  |
| Audio Spectrogram | `audio-spectrogram` | See frequencies over time; find the dominant pitch | MISSING |  |  |
| Audio to WAV Converter | `audio-converter` | Convert MP3, M4A, Ogg, FLAC or video audio to WAV (16/24/32-bit, any sample rate) | MISSING |  |  |
| Audio Trimmer | `audio-trimmer` | Cut a section of audio and save it as WAV | MISSING |  |  |
| Binaural Beats | `binaural-beats` | Slightly different tones in each ear (headphones) | MISSING |  |  |
| Change Audio Speed | `audio-speed` | Speed up or slow down audio (pitch follows, like a tape) | MISSING |  |  |
| Change Audio Volume | `audio-volume` | Make audio louder or quieter, with fades | MISSING |  |  |
| Change Tempo (Keep Pitch) | `audio-tempo` | Faster or slower audio without the chipmunk effect | MISSING |  |  |
| Change Video Speed | `video-speed` | Speed up or slow down a video (audio pitch is kept) | MISSING |  |  |
| Compress Video | `video-compress` | Smaller video by lowering resolution and bitrate | MISSING |  |  |
| Crop Video | `video-crop` | Crop to 1:1, 9:16, 4:5 or 16:9 | MISSING |  |  |
| DTMF Tone Generator | `dtmf-generator` | Telephone keypad tones for any number | MISSING |  |  |
| Extract Audio from Video | `extract-audio` | Save a video’s soundtrack as WAV (trim and fade optional) | MISSING |  |  |
| Frequency Sweep | `frequency-sweep` | A tone gliding from low to high, test speakers and hearing | MISSING |  |  |
| GIF Frame Extractor | `gif-frames` | Split an animated GIF into individual frames (also in images) | MISSING |  |  |
| Images to GIF | `gif-maker-media` | Turn a set of images into an animated GIF | MISSING |  |  |
| Metronome | `metronome` | Accurate clicks with accents, 30–260 BPM (also in utilities) | MISSING |  |  |
| Normalize Audio | `normalize-audio` | Raise the level so the loudest peak hits a target | MISSING |  |  |
| Pitch Shifter | `audio-pitch` | Shift pitch up or down in semitones, keeping the length | MISSING |  |  |
| Remove Audio from Video | `mute-video` | A silent copy of your video | MISSING |  |  |
| Remove Silence | `remove-silence` | Cut long pauses and trim silent starts and ends | MISSING |  |  |
| Resize Video | `video-resize` | Scale a video down to any size | MISSING |  |  |
| Reverse Audio | `reverse-audio` | Play a recording backwards | MISSING |  |  |
| Rotate / Flip Video | `video-rotate` | Turn a sideways video upright or mirror it | MISSING |  |  |
| Screen Recorder | `screen-recorder` | Record your screen, a window or a tab, with mic and system audio | MISSING |  |  |
| Stereo ↔ Mono | `stereo-to-mono` | Mix to mono, duplicate to stereo, swap or extract channels | MISSING |  |  |
| Tone Generator | `tone-generator` | Sine, square, saw and triangle tones at any frequency (also in utilities) | MISSING |  |  |
| Trim Video | `video-trim` | Cut a clip out of a video and save it (re-encoded in real time) | MISSING |  |  |
| Video Converter (WebM / MP4) | `video-converter` | Re-encode a video to WebM or MP4, whatever this browser can encode | MISSING |  |  |
| Video Frame Extractor | `video-frames` | Save frames at any time or interval as images | MISSING |  |  |
| Video Metadata | `video-inspector` | Duration, resolution and frame preview | MISSING |  |  |
| Video Thumbnails | `video-thumbnails` | A grid of evenly spaced thumbnails from a video | MISSING |  |  |
| Video to GIF | `video-to-gif` | Turn a short clip into an animated GIF | MISSING |  |  |
| Voice Recorder | `voice-recorder` | Record audio from your microphone, save as WebM/M4A or WAV | MISSING |  |  |
| Waveform Viewer | `audio-waveform` | Render a waveform image for any audio file | MISSING |  |  |
| Webcam Photo | `webcam-photo` | Take photos with your camera, with a countdown (also in images) | MISSING |  |  |
| Webcam Recorder | `webcam-recorder` | Record video from your camera and microphone | MISSING |  |  |
| White / Pink / Brown Noise | `noise-generator` | Noise for focus, sleep or acoustic testing (also in utilities) | MISSING |  |  |

## Our tools with no JellyKit equivalent

- `uuid-v7-generator`: UUID v7 Batch Generator
- `unicode-security-inspector`: Unicode Security Inspector
- `sql-query-formatter`: SQL Query Formatter
- `javascript-formatter`: JavaScript Formatter
- `typescript-formatter`: TypeScript Formatter
- `graphql-formatter`: GraphQL Formatter
- `python-formatter`: Python Formatter
- `lua-beautifier`: Lua Beautifier
- `php-beautifier`: PHP Beautifier
- `http-header-inspector`: HTTP Header Inspector
- `online-clipboard`: Online Clipboard
- `invisible-unicode-character`: Invisible Unicode Character
- `pdf-to-word`: PDF to Word
- `pdf-to-excel`: PDF to Excel
- `pdf-to-powerpoint`: PDF to PowerPoint
- `pdf-to-markdown`: PDF to Markdown
- `insert-pages`: Insert Pages
- `add-blank-page`: Add Blank Page
- `linearize-pdf`: Linearize PDF
- `ocr-pdf`: OCR PDF
- `repair-pdf`: Repair PDF
