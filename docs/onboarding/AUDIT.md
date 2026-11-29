# Token connection: audit and result

Source for "before": reading `apps/web/src/app/page.tsx`, `actions.ts`, `apps/worker/src/app.ts` at dd4b4c1. No live instance was opened.

## Before / after (first-time user, official Telegram Bot)

| | Before | After |
|---|---|---|
| Admin screens to reach "bot connected" | 0 (no bot screen existed; page showed the approval queue) | 1 (connect screen is the whole page while no bot is connected) |
| Input fields | token via `wrangler secret put` (terminal) + `tokenEnvName` and name via `POST /api/bots` (API) | 1 (the token) |
| Round trips to an outside site | 1 (BotFather) | 1 (BotFather), steps shown beside the field |
| Terminal / API steps | 3 (secret put, `POST /api/bots`, `POST /api/channels`) | 0 with a durable secret store (local file store); 1 (`wrangler secret put`) on Workers |
| Check of the pasted value | none until first publish | format check while typing (Japanese reason + fix), then `getMe` on submit |
| Next step after connecting | none | one card: register channel, then first draft, then queue |

Channel registration and a channel picker for drafts also moved into the screen (before: no UI, draft form took an internal UUID).

## Decisions
- OAuth is not available: Telegram issues bot tokens only through @BotFather (https://core.telegram.org/bots/features#creating-a-new-bot, https://core.telegram.org/bots/tutorial). Bot API "managed bots" (https://core.telegram.org/bots/api, getManagedBotToken) lets a manager bot create child bots, but needs an existing bot token first; not evaluated further (follow-up, no approval needed).
- Token length is not stated by Telegram: "unknown", never checked. `getMe` decides.
- Tokens stay in the secret store; the DB keeps `tokenEnvName` only. On a store that cannot persist (Workers) the screen refuses to save and shows `wrangler secret put <NAME>`, then registers by name.

## Cloud side (read only, origin/main 9f85724)
- Telegram is not provisioned (`src/automation/telegram-harness.ts`: not a ProductId). Cloud calls an owner-run worker listed in `TELEGRAM_HARNESS_ORIGINS`.
- `wrangler.jsonc` line 100 sets it to `https://teleharness-bot.line-crm-api.workers.dev` (commit c29a9cc), so "unset" from PR #53 is out of date in `main`. What is deployed was not checked.
- That adapter calls tools like `get_bot_status`, `list_plans`; this repo's MCP has none, so this repo is not what that origin serves.
- To T-558: Cloud's connect screen (MCP key + bot username) could reuse the paste-and-verify pattern. No Cloud code touched.

## Screenshots
`shots/`: demo states (sample values only) and the real dry-run flow.
