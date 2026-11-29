# PR: connect the Telegram bot from the admin screen

Connect screen first when no bot is connected; paste check, `getMe` verify, Japanese errors, one next step, `/demo` with every state.

| | Before | After |
|---|---|---|
| Screens | 0 (no UI) | 1 |
| Inputs | 3 across terminal/API | 1 |
| Outside-site trips | 1 | 1 (steps beside field) |
| Terminal/API steps | 3 | 0 (local) / 1 (Workers) |

See docs/onboarding/AUDIT.md. For T-558: reuse the pattern in Cloud; Telegram offers no OAuth for bot tokens.
Tests: `pnpm check` (386 pass). Codex review not run.
