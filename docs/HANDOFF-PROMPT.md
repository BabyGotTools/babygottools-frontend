# Prompt for the next AI session

Copy everything below the line into the AI coding assistant, opened in the `babygottools-frontend` folder.

---

You are continuing an in-progress project on **Baby Got Tools**, a Next.js 15 + React 19 + TypeScript +
Tailwind v4 site of free, privacy-first, in-browser tools. The goal: build our own version of every tool listed
on https://jellykit.site that we don't have yet, one category at a time, with no tool duplicated, and every page
following the site's existing design (the redesigned home page theme: same shell, tokens, spacing and colours).

## Read these first, in this order (they are the source of truth, not your memory)

1. `docs/CONTINUATION.md`: how tools are built (the "kit" layer), the batch workflow, QA scripts and rules.
2. `docs/tool-development-progress.md`: category plan, per-tool status, the Business record (the latest category), known issues.
3. `docs/heartbeat.md`: last known state.
4. `docs/tool-inventory.md`: all 549 JellyKit tools and whether we cover them.
Then run `git log --oneline -8` and `git status`.

## Where things stand

- Done and committed: Text (37), Utilities (78), Developer (72), Data (20), Security (11 + 3 covered by
  existing tools), Design (29; 4 near-duplicate pages folded in), Business (21; 2 folded in). 810 unit tests
  pass; production build passes (362 pages).
- **Next: category 8, Social** (17 inventory items in `tool-inventory.md`). Many Unicode text styles were already
  built in Text (fancy, bold, cursive text…): check every item against the existing tools first, write a Social
  plan into the progress doc (builds, folds, batches), then build.
- Then, in order: Files, Images, PDF, Media. After all categories: a full regression test of
  every tool (see "Final regression requirement" in the progress doc), and revisit the deferred LaTeX Editor.

## How to work (rules the owner set)

- One category at a time; inside it, one tool at a time: research → plan → implement → test → fix → verify →
  document. Don't mark anything complete without tests passing and its page checked in a browser.
- **Never create a tool that already exists** under another name. Before building, search
  `data/**/*.ts` for overlapping tools; `tests/kit/no-duplicates.test.ts` must keep passing (unique slugs and
  titles). If two JellyKit pages are the same idea, build one.
- UI must match the existing theme: reuse `FormWorkspace`, `TextToolWorkspace` and the card/button classes
  already used in `features/kit/*/components`; use theme tokens (`bg-surface-container-*`, `text-on-surface*`,
  `border-line`, etc.), never hard-coded colours (exceptions: white behind barcodes/QR, user-content colours).
- Every category must pass, before its commit: `npx vitest run`, `npx tsc --noEmit`, a clean production
  build into `.next-qa`, the click test on every new page against `next start -p 3200`, the layout audit
  (`scripts/qa/layout-audit.mjs`, 390/768/1440 px), and screenshots of custom interfaces at desktop, phone and
  dark mode. Fix what you find. Charts must follow the dataviz rules (validated palette, legend for 2+ series,
  table view, readable at phone width).
- Use a separate build folder so the owner's own dev server is never disturbed:
  `NEXT_DIST_DIR=.next-qa`. Before any build, make sure nothing is listening on port 3200 (an orphaned server
  corrupts the build). Afterwards run `git checkout -- tsconfig.json next-env.d.ts`.
- Commit after each completed category, on the current branch, staging only files you changed.
  **Do not commit `package.json`'s `"dev": "next dev -p 3100"` change**: it's the owner's local setting.
- Keep `docs/tool-development-progress.md`, `docs/heartbeat.md` and `docs/CONTINUATION.md` updated as you go,
  so the next session can resume exactly where you stop.
- Write user-facing copy in plain, specific English (short sentences, no hype, no "seamless/powerful/robust").
  Each tool needs a 2–3 sentence description and 2–3 real FAQs; the privacy FAQ is added automatically
  (override it with `privacy` only if the tool really sends data, like the HTTP client).
- Windows + Git Bash: prefix commands that pass `/paths` with `MSYS_NO_PATHCONV=1`.

## Open decision for the owner (don't change without asking)

Two near-duplicate pairs existed before this work: `sql-query-formatter` vs `sql-formatter`, and
`css-beautifier` vs `css-minifier`. Removing either drops a live URL, so they were left in place.

The existing PDF tools embed fonts with pdf-lib's `subset: true`, which blanks most letters of Arimo (see Known
issues in the progress doc). Business uses a safe workaround (`prune.ts`); switching the PDF tools to it is
waiting for the owner's go-ahead.

Start by reading the docs, then research Social and write its plan into the progress doc before building.
