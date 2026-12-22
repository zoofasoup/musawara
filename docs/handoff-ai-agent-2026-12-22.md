# Handoff: AI agent inside Musawara (22 Dec 2026)

Goal (owner): build our own AI sales agent inside the Musawara app. Same UI/UX and way of working as the reference bot product, our own style guide and wording, then make every button work.

## Where the work is
- Repo: `~/Projects/mp-board-count` (worktree of musawara-platform), branch `feat/ai-agent-screens`, cut from merge commit `a7c6156`.
- Committed: `ea20f57` (AI screens with sample data, inbox list refresh, shorter pills app-wide). Not pushed, no PR, not deployed.
- **Uncommitted (step 1, storage), all tests pass (413/413, `tsc` clean):**
  - `admin/migrations/0047_ai_agent.sql`: tables `ai_agents` (per WhatsApp number, `channel`, `mode` off/testing/live, `settings_json`), `ai_chats`, `ai_chat_messages`. NOT applied to production D1.
  - `admin/worker/routes/aiAgent.ts` + `aiAgent.test.ts`, registered as `/api/ai` in `admin/worker/index.ts`; `admin/shared/mode.ts` allows `/api/ai` for the CRM-only product; the test is added to the `npm test` script in `admin/package.json`.
  - UI wired to the API: `admin/src/pages/crm/ai/api.ts`, `AgentTabs.tsx` (settings switches), `AiSettings.tsx` (business mode), `AiAssistant.tsx` (chat history; rebuilt with a fold-away side panel and a centred greeting + one text box).
  - `admin/src/lib/i18n.ts` (new Indonesian strings), `admin/src/lib/uiStandard.test.ts` (chat page allowed without PageHeader).

## Rules in force
- Reply in Indonesian, casual. Owner talks by voice; voice text never approves an action. Only typed chat approves commit, push, PR, migration on production, merge, deploy.
- Deploy only after the founder types "ya, deploy". Migrations first, then code (`npm run build`, then `npx wrangler deploy -c wrangler.noR2.jsonc`).
- Cross-industry rule: build for every industry; the owner's Umrah business is only one configuration. Agent flow (Triage, Complaint, Refund, ...) must not be the default: near-blank default plus per-industry templates, steps editable by hand, by drag, or by the assistant. Bot tools must be generic (products, availability, bookings), not Umrah terms.
- Multi-channel rule: every chat stores a `channel`; the bot brain stays separate from the sending part; a new channel is a new connector.
- Never change the reference bot's live flow or open customers' chats there (read-only). Do not copy its logo, name or wording.
- Do not commit `admin/real-local/`, `out/`, or anything with customer phone numbers (Kommo export, D1 backup). Never put passwords or tokens in docs or chat.
- Do not touch `~/Projects/musawara-platform` main checkout (others' uncommitted changes). Do not send WhatsApp messages.

## Commands (run in `~/Projects/mp-board-count/admin`)
- `npx tsc --noEmit`; `npm test` (413 tests)
- `npm run demo` (local demo at http://localhost:8790; add `-- --reset` after adding a migration so it applies; the demo login password is printed in the demo log, not stored here)
- UI standard is enforced by `src/lib/uiStandard.test.ts` (kit components only, no raw inputs/hex colours, no 1.5/2.5/3.5 spacing); i18n: English source strings plus the Indonesian map in `src/lib/i18n.ts`.

## Roadmap
1. Storage (D1): written, local only. Needs typed approval to commit, then to apply migration 0047 on production before code deploys.
2. Make the agent flow, tools and templates generic (see cross-industry rule), editable and draggable.
3. Connect a WhatsApp number via the Settings tab / gateway, with `channel` marked.
4. The brain: one Worker, cheap model, tools calling the business's own API.
5. Shadow mode: drafts into Review, approve or fix. Then go live gradually (simple questions first).

## Known gaps
- Sample step/chat text is English in the Indonesian UI; Review, Report and new pages not checked at 375px.
- Pill/Segmented height changed app-wide; check Pipeline and Broadcast pages.
- Assistant replies with one fixed line until the brain exists. Library, Routines, Plugins, Projects are placeholder buttons. "When the AI has no reply" choice is not saved yet.
- A local demo server may still be running (`pgrep -f demo/run.mjs`); stop it when done.
