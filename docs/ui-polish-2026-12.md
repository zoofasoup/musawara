# UI polish, audit PR 11 to 13 (2026-12-14)

Branch `feat/ui-polish`, three commits. Measured with `npm run audit:pages` (`docs/page-audit-2026-12-14/`) against `docs/page-audit-2026-12-13/`.

| Measure | 13 Dec | 14 Dec |
|---|---|---|
| Pages with h1 other than 1 | 16 | 1 (Style guide, on purpose: it demos the page header) |
| Missing loading or error state | 9 | 2 (Profile, no data to load) |
| Small tap targets at 375px (all pages) | 209 | 47 |
| Pages with more than one primary button | 2 | 1 (Style guide, a demo) |

## What changed
- **PR 11 states:** Settings sections, Data input (client list), Sales, and the CRM pages when the gateway is down now show a skeleton, then an error with "Try again". `ClientScope` now exposes `error` and `reload`.
- **PR 12 h1 and language:** the client frame's hidden h1 is only on the Overview, the CRM layout names the section while a page cannot render, the client portal home has an h1. `Section` titles and hints translate; about 90 Indonesian strings added; Settings, Profile and card discussion wrapped in `T`/`t()`.
- **PR 13 taps:** pill tabs and Segmented 44px on phones, My tasks and project links, client rows on Home. Profile: "Change password" and two-factor "Set up" are secondary. The audit now ignores hidden checkbox inputs (they were counted as 1px targets).

## Still open
- Project chips in dense task rows are about 19px tall (44px would bloat rows).
- Still English in Indonesian mode: Projects page, ProjectDetail text, Creatives and Assets filters, Report.
- Profile has no loading or error state because it loads nothing.
- Audit may miss Planning's error state and the card page's loading state (timing; the code has both).
- `dev/page-audit.mjs` gained `ONLY=slug,slug` and `ROLE=admin` for quick re-checks.
