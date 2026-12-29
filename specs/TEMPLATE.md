# <Feature name> — implementation spec

<!-- Template from tzpca/agent-config/templates/SPEC_TEMPLATE.md. Author: @Code Planner. Save as specs/<feature>.md in the project repo. Specs are temporary work orders: archive them to specs/archive/ (or delete them) once the feature PR merges. -->

- **Repository:** `tzpca/hsk4-chinese-lessons`, base `main` = `<sha>`
- **Suggested branch:** `feat/<feature>`
- **Requested by:** <Project Manager> (issue or request link)
- **Status:** draft | ready for Code | in progress | done

## 1. Goal & Non-Goals

**Goal**

- <what this change achieves for the user>

**Non-goals**

- <what this change deliberately does not do>

## 2. Behavior, Copy & Assets

- **Behaviour:** <user-visible behaviour, states, edge cases, mobile, accessibility, reduced motion / no-JS fallbacks>
- **Copy:** <exact text, reviewed by @Curator if needed; never the exam name>
- **Assets:** <images, icons, audio, graphics, reviewed or supplied by @Graphic Designer if needed; record source and licence>

## 3. Technical Contract

- **Files allowed to change:**

  | File | Change |
  | --- | --- |
  | `<path>` | <change> |

- **Files that must stay unchanged:** <list, if relevant; e.g. `robots.txt`, `.nojekyll`, `lessons/chapter-01.html`>
- **Interfaces:** <APIs, data formats, events, `localStorage` keys, public functions, URLs>
- **Dependencies:** <new libraries and versions, via @Procurement if needed; default is none>
- **Compatibility:** <browsers, devices, existing data, `localStorage` state or legacy URLs>

## 4. Acceptance Criteria

Each criterion must be checkable as pass or fail from outside the code and tagged with its required verification type: `[unit]`, `[e2e]`, or `[manual-only: <reason>]`. Criteria tagged `[unit]` or `[e2e]` must become permanent tests committed to the repository and run in GitHub Actions CI.

- **AC-1 `[unit | e2e | manual-only]`:** <observable result>
- **AC-2 `[unit | e2e | manual-only]`:** <observable result>
- **AC-3 `[unit | e2e | manual-only]`:** <observable result>
- **AC-N `[ci]`:** No personal information or secrets are introduced in files, output or the deployed site.
- **AC-N+1 `[ci]`:** `npm test` passes, including the `scripts/check-data.mjs` checks for robots rules, forbidden branding and forbidden DOM sinks.

## 5. Guardrails & Release Gate

- **Guardrails:** follow `DESIGN.md` and `AGENTS.md`: vanilla JavaScript with DOM-only rendering, `noindex, nofollow` on every page, legacy URLs, stable `localStorage` keys, audio attribution, and a regenerated `data/search-index.json` after vocabulary edits.
- **Tests:** unit tests by `@Code`; functional/E2E tests by `@Test`; CI must pass.
- **Release gate:** merge only after CI pass, `@Code Planner` review and independent QA PASS from `@Test`.
- **Approval:** <"none beyond the merge gate" or "Owner approval required via the Project Manager because ...">
- **Retry cap:** 3 fix cycles, then escalate to `@Code Planner`.
