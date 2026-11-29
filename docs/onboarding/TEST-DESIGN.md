# Test design: first connection

| Layer | What | File |
|---|---|---|
| Unit | paste mistakes, no echo of the value, no length guess, getMe failure mapping, secret name rule | `packages/shared/src/token-check.test.ts` |
| Worker routes (fake Telegram) | auth; stage walk; check stores nothing; rejected / network off / not-a-bot / dry-run label; save to secret store only, idempotent, refuses on non-durable store, register by secret name | `apps/worker/src/setup.test.ts` |
| Model | one next action per stage; hint tones; demo covers every id | `apps/web/src/lib/setup-model.test.ts` |
| Render (SSR) | every demo state renders with one next action; how-to beside input; media slots; button disabled until valid; masked input | `apps/web/src/components/screens.test.tsx` |
| Manual, once (dry-run) | real worker + Next dev + Playwright: username blocked, valid paste connects and moves to channel step, no console errors | `shots/` |

Not covered: live `getMe` (tests must not reach api.telegram.org); Workers deploy; figure/video content (T-559).
Demo: `pnpm --filter web dev`, open `/demo` (no env needed).
