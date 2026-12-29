# AGENTS.md — Chinese Lessons

<!-- From tzpca/agent-config/templates/AGENTS_TEMPLATE.md. -->

Project rules for `tzpca/hsk4-chinese-lessons`. Org-wide rules live in `tzpca/agent-config` (`AGENTS.md`, `roster.yaml`, `workflows/build-workflow.md`). If this file conflicts with a direct instruction from the Owner, the Owner's instruction wins.

## Project

- **Purpose:** A static, mobile-friendly Mandarin Chinese practice site with lessons, stroke practice, flash cards, word popovers, audio and global search across 4 levels and 70 chapters.
- **Owner bot:** the Project Manager for this repository, listed in `tzpca/agent-config/roster.yaml`.
- **Live site / preview:** https://tzpca.github.io/hsk4-chinese-lessons/ (GitHub Pages, deployed from `main`)
- **Design:** `DESIGN.md` (compact guardrails, owned by `@Code Planner`)
- **Specs:** `specs/` (active work only; merged specs go to `specs/archive/`)

## Setup and commands

```bash
npm ci                                   # install dev dependencies (@playwright/test)
npx playwright install chromium          # only if no system Chrome is available
npm run check:data                       # fast data, privacy and safety checks (scripts/check-data.mjs)
npm run test:browser                     # Playwright end-to-end tests
npm test                                 # check:data + Playwright (same as CI)
node scripts/build-search-index.mjs      # regenerate data/search-index.json after content edits
python3 -m http.server 8000              # local preview (pages need a static server, not file://)
BASE_URL=https://tzpca.github.io/hsk4-chinese-lessons/ npm test   # run against the live site
```

## Layout

| Path | Purpose |
| --- | --- |
| `index.html`, `lesson.html`, `flashcards.html` | HTML shells rendered client-side |
| `lessons/chapter-01.html` | Legacy redirect stub; must keep working |
| `assets/*.js`, `assets/style.css` | Classic vanilla JavaScript modules and stylesheet |
| `assets/audio/` | Headword MP3 recordings (Audio-CMN, CC BY-SA 4.0) |
| `data/` | Manifest, chapter JSON, audio manifest, generated search index |
| `scripts/` | `check-data.mjs` and `build-search-index.mjs` (development only) |
| `tests/` | Playwright suite, helpers and local static server (development only) |
| `.github/workflows/ci.yml` | CI: `build-and-test` and `secret-and-pii-check` |
| `DESIGN.md`, `README.md` | Guardrails; usage, content and feature documentation |
| `specs/`, `specs/archive/` | Active specs and template; archived implemented specs |

## Rules for this project

- Follow the v2 build workflow: full features through `@Code Planner`, trivial edits on the fast path.
- Code and permanent tests are the source of truth for what this project does. Keep `DESIGN.md` a compact guardrail document; update it in place only when architecture, constraints or hard-to-reverse decisions change.
- `specs/` holds only active work; archive merged specs to `specs/archive/` or delete them.
- Track tasks, bugs and blockers in GitHub Issues; use the pointer handoffs in `tzpca/agent-config/standards/handoffs.md`.
- Commit as `tzpca <370948749+tzpca@users.noreply.github.com>`.
- No personal information or secrets in code, docs, data files or commits.
- Vanilla HTML, CSS and classic JavaScript only: no framework, bundler, build step or backend. Never use `innerHTML`, `outerHTML`, `insertAdjacentHTML` or `document.write`, and no inline styles or inline event handlers.
- Never put the exam name in site text, assets, data or user-facing strings; the repository name and URL are the only unavoidable exception.
- Every HTML page keeps `<meta name="robots" content="noindex, nofollow">`; keep `robots.txt` (`Disallow: /`) and `.nojekyll`.
- Keep legacy URLs working: `lesson.html?chapter=NN` and `lessons/chapter-01.html` open Level 4 (`defaultLevel` stays `"4"`).
- Keep the content counts (4 levels, 70 chapters, 1,276 word entries) unless a content change intentionally updates them and the pinned counts in `scripts/check-data.mjs`.
- Keep the Audio-CMN (CC BY-SA 4.0) attribution in the footer and `README.md`, and the `zh-CN` speech-synthesis fallback for headwords without a recording.
- After editing vocabulary, regenerate `data/search-index.json` with `node scripts/build-search-index.mjs`; `scripts/check-data.mjs` fails on a stale index.
- Keep existing `localStorage` keys (`chinese-lessons.pinyin`, `chinese-lessons.flags`, `chinese-lessons.audio-rate`) and flag keys stable.
- Hanzi Writer stays pinned to 3.7.3 on jsDelivr with its SRI hash and loads only when a stroke-practice panel opens.
- Do not commit local runtime files such as `word-of-the-day-history.json`.

## Release

- Merge requires CI pass (`build-and-test` and `secret-and-pii-check`), `@Code Planner` review and independent QA PASS from `@Test`.
- Merging to `main` publishes the site on GitHub Pages automatically.
