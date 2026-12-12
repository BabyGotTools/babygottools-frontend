# Continuation guide

Read this first in every new session, then `tool-development-progress.md` and `heartbeat.md`.

## Goal

Implement every JellyKit tool that is missing here (see `tool-inventory.md`), one category at a
time and one tool at a time, each fully tested before it is marked COMPLETE. Commit after every
completed category.

## How a new tool is built (the "kit" layer)

New tools do not copy the heavy hand-written pattern of the first 78 tools. Each one is:

1. **Engine**: a pure function in `features/kit/<category>/engines.ts` (no DOM), so it is unit-testable.
2. **Spec**: a client-side entry in `features/kit/<category>/specs.ts` that says which shared
   workspace renders it (text transform, calculator, …), its options and its sample input.
3. **Registry entry**: a compact definition in `data/kit/<category>.ts`, expanded into a full
   `DevTool` by `defineKitTool()` (`data/kit/defineKitTool.ts`), then appended to the category's
   existing registry (e.g. `textTools`) so the route, hub page, search, footer and sitemap pick
   it up automatically.
4. **Tests**: `tests/kit/<category>.test.ts`, covering normal input, empty input and edge cases.

`components/tools/ToolWorkspaceLoader.tsx` falls back to `KitWorkspace` for any tool whose
registry entry has a `kit` field.

Three spec kinds exist (`features/kit/types.ts`):
- `kind: "text"` (default): text in, text out (`TextToolWorkspace`).
- `kind: "form"`: labelled fields in, result rows / table / SVG out (`FormWorkspace`). Used by
  calculators, converters, date tools, barcodes. `live: true` re-runs every second (clocks),
  `random: true` adds a New button, `swap: [a, b]` adds a Swap button.
- `kind: "component"`: a hand-written React component for tools with their own interaction
  (timers, calculators, QR scanner), registered in `features/kit/<cat>/components.ts`.
Form results can include `code: { label, text }`, shown as a monospace block with its own Copy button
(generators: SQL, cURL, fetch…). Kit definitions accept `category` (developer hub filter) and `privacy`
(replaces the automatic "nothing is uploaded" answer, for tools that do send data, like the HTTP client).
Form results can also include `preview: { html, css, height?, bg?, fonts? }`, rendered in an iframe with
`sandbox=""` (no scripts, no same-origin). `features/kit/workspaces/previewDoc.ts` builds its document with its
own CSP (`default-src 'none'`, inline styles, `data:` images and fonts, and only https font stylesheets that a
spec passes in `fonts`); generated CSS has `</style` escaped. `swatches: { color, label?, value? }[]` shows
colour chips that copy their value. Field types: `colorText` (any CSS colour as text plus a native picker; the
picker converts the colour to hex through canvas `fillStyle`) and number fields with `slider: true`.
Design components share small UI pieces (cards, inputs, buttons, slider, colour field, file drop, code block,
SVG→PNG helper) in `features/kit/design/components/ui.tsx`; reuse them for later categories.
Business documents (invoice, quote, receipt…) share `features/kit/business/components/DocBuilder.tsx`; a new
document type is an entry in `DOC_KINDS` (`doc.ts`) plus a one-line wrapper export. To make any PDF with real
fonts, reuse `layout.ts` (operations measured with `measure.ts`) and `pdf.ts`; **never embed fonts with pdf-lib's
`subset: true`** (it blanks most Arimo letters); embed with `embedPrunedFont` / `embedPdfFont` from `features/pdf-tools/engines/pdfFonts.ts` instead.
Business tools live in the Everyday registry (`data/utilityTools.ts`, kit `"business"`).
Social (kit `"social"`) is split: text tools in `data/textTools.ts`, image tools in `data/imageTools.ts` (both
from `data/kit/social.ts`). The canvas image editor (`features/kit/social/components/ImageMaker.tsx`) takes a
list of preset ids from `presets.ts`; a new platform page is a preset plus a one-line wrapper. Reuse
`draw.ts` (`readImage`, `drawCover`, `canvasBlob`, bundled fonts via FontFace) for any canvas tool, and
`fflate`'s `zipSync` for multi-file downloads (see `ImageResizer.tsx`).
Files (kit `"files"`): eight tools in `data/utilityTools.ts`, `batch-images` in `data/imageTools.ts` (both from
`data/kit/files.ts`). For any tool that takes files or folders, reuse `FilesDrop` from
`features/kit/files/components/pick.tsx` (folder buttons and drag-drop of folders included); ZIP listing,
signature detection and byte helpers are in `features/kit/files/`.
Images (kit `"images"`, `data/kit/images.ts` → `data/imageTools.ts`): every tool is a component listed in
`features/kit/images/slugs.ts` (slug → export name) and loaded by `components.ts`. Preset pages are one-line
wrappers around a shared editor (`ImageConverter`, `EffectsEditor`, `ScreenshotStudio`). For any image tool,
reuse `components/shared.tsx`: `useSingleImage` (full image + preview copy ≤ 1100 px), `ImageDrop` (with a
sample image), `PxView`/`CanvasView` (checkerboard behind transparency), `ExportBar` (PNG/JPG/WebP/AVIF via the
existing WASM encoders), and `ImageList.tsx` for several images in order. Pixel work uses the `Px` type from
`effects.ts`; keep it pure so it can be unit-tested. GIFs: `gifenc` (types in `features/kit/images/gifenc.d.ts`).
PDF (not a kit category): new PDF tools join the original PDF hub. Registry entries are compact `more()` calls in
`data/pdfToolsMore.ts` (appended to `data/pdfTools.ts`); `how: [title, desc]` and `how3` override steps 2 and 3
of the How-to block. Workspaces are in `features/pdf-tools/workspaces/more/`, mapped slug → export in
`loaders.tsx`. `OnePdfTool.tsx` is the generic shell (one PDF in, options, a debounced preview of the real
output, which the Download button reuses). Engines are pure and tested: `engines/pages.ts` (margins, resize,
crop, booklet, duplicate, reverse, interleave), `security.ts` (qpdf passwords and permissions), `inspect.ts`
(fonts, colour, version, sizes, metadata, images, structure tree, word count), `view.ts`, `edit.ts` (editor items,
annotations, redaction), `stamp.ts` (`toPageSpace` maps visible-page coordinates on rotated pages). qpdf comes
from `getToolkit()` (`engines/pdfStudio.ts`); tests use `createPdfToolkit` from `pdfstudio`. **Redaction rule:**
pdf-lib keeps unreferenced objects when it saves, so a redacted page must be replaced, every reference to the old
page rewritten, fields on it and the structure tree dropped, and the file rewritten through qpdf (`tk.compress`),
which writes only reachable objects; `tests/pdfEdit.test.ts` checks the removed text is gone (plain and hex).
Related tools may point to any hub: `expandKitTools` keeps `relatedSlugs`, resolved on the tool page by
`resolveRelated` (`data/related.ts`); `tests/kit/related.test.ts` fails on a dead slug.
`KitWorkspace` wraps every loaded tool in `data-tool-ready`, which the click test waits for.
`scripts/qa/probe-playgrounds.mjs` checks the playground runtimes in a real browser.
To add a category, add its loaders to `LOADERS` / `COMPONENT_LOADERS` in `KitWorkspace.tsx` and
extend `KitCategory` in `data/devToolTypes.ts`.

## Verification per category

- `npx vitest run` (all tests, including the original 194)
- `npx tsc --noEmit`
- production build into a separate folder so a running server is not disturbed:
  `NEXT_DIST_DIR=.next-qa npx next build` then `NEXT_DIST_DIR=.next-qa npx next start -p 3200`
  (`.next-qa/` is git-ignored). Afterwards restore `tsconfig.json` and `next-env.d.ts`
  (`git checkout -- tsconfig.json next-env.d.ts`), which Next rewrites for the other folder.
- route check: every `/tools/<slug>` of the category returns 200
- browser click test: `node scripts/qa/click-test.mjs <browser.exe> http://localhost:3200 out.json <paths…>`
  (clicks every button and reports JavaScript errors). For long runs, start it in the
  background and write to a log file, so a session cut-off does not lose the results.

- layout audit: `node scripts/qa/layout-audit.mjs <browser.exe> http://localhost:3200 out.json <paths…>`
  (390/768/1440 px: sideways scroll, content off screen, overlapping text, tap targets under 24 px).
  Required for every category from Data onwards, together with a check for hard-coded colours in new
  components (only barcode/QR white, camera black and user-content colours are allowed).

On Windows Git Bash, prefix commands that pass `/paths` with `MSYS_NO_PATHCONV=1`. Without it, Git Bash turns `/tools/x` into
`C:/Program Files/Git/tools/x` and browser scripts fail with "Cannot navigate to invalid URL" (pages look blank).

**Server hygiene (learned the hard way):** stopping a background `next dev`/`next start` task
does not always kill its Node child. Before any build, make sure nothing listens on port 3200
(PowerShell: `Get-NetTCPConnection -LocalPort 3200 -State Listen`), stop it if it is our QA
server, then delete `.next-qa` and build. Never build while a dev server uses `.next-qa`: the
build ends up missing chunks (`Cannot find module './NNN.js'`) and every tool page returns 500.

## Adding a tool quickly

Each tool's engine function, spec, registry entry and tests can be appended in one step with a
snippet file of four sections (`=====ENGINE`, `=====SPEC-IMPORT`, `=====SPEC`, `=====DEF`,
`=====TEST-IMPORT`, `=====TEST`), applied with
`python scripts/qa/add-kit-tool.py . <category> <snippet.txt>`. It edits these four files:
`features/kit/<cat>/engines.ts`, `features/kit/<cat>/specs.ts`, `data/kit/<cat>.ts`,
`tests/kit/<cat>.test.ts`. Shared spec helpers in `features/kit/text/specs.ts`:
`extractOpts`/`extractResult` (extractors) and `styleSpec` (Unicode styles, `unicodeStyles.ts`).
A spec can return `items` to render a per-item copy list.

## Batch workflow (how the last four categories were built)

1. Write several tools into one bundle file: sections `#####FILE <name>` then `=====ENGINE`, `=====SPEC-IMPORT`,
   `=====SPEC`, `=====DEF`, `=====TEST-IMPORT`, `=====TEST` (copy any bundle-shaped block from git history,
   e.g. `git show 8a43b61 -- features/kit/developer/specs.ts` for spec style).
2. `python -I scripts/qa/split-bundle.py <bundle.txt>` writes one `<name>.txt` per tool next to it.
3. Start the QA server: `NEXT_DIST_DIR=.next-qa npx next dev -p 3200` (background).
4. `source scripts/qa/run-tools.sh; run_tools <category> <dir> <file:slug> ...` adds each tool, runs its tests
   and clicks its page; it stops at the first failure. Fix, then re-run the same command (already-added tools
   are re-tested, not added twice).
5. Custom interfaces go in `features/kit/<cat>/components/*.tsx`, registered in `features/kit/<cat>/components.ts`
   before running tests (a registry test checks every component spec has a component).
6. New category: copy `data/kit/security.ts`, `features/kit/security/{engines,specs,components}.ts` and
   `tests/kit/security.test.ts` as a template, add loaders in `features/kit/KitWorkspace.tsx`, and append
   `expandKitTools(...)` in the right registry (`data/devTools.ts` for developer-hub tools).

Category done = full `npx vitest run`, `npx tsc --noEmit`, clean `.next-qa` production build, click test of every
new page on `next start`, layout audit at 3 widths, screenshot check of custom interfaces at desktop + phone +
dark, `git checkout -- tsconfig.json next-env.d.ts`, docs updated, then commit (never commit the owner's
`package.json` dev-port change: stage only the files you changed).

## Resume procedure

1. Read the three docs. 2. `git status` and `git log -5` to see unfinished changes.
3. Find the first tool in the active category whose stage is not COMPLETE and resume at that stage.
4. Never redo a COMPLETE tool unless a regression test fails.
