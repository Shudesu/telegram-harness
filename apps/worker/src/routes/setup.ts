import type { Hono } from "hono";
import {
  VERIFY_MESSAGES,
  checkBotTokenInput,
  classifyGetMeFailure,
  isRecord,
  redactSecrets,
  suggestTokenEnvName,
  validateTokenEnvName,
} from "@telegram-harness/shared";
import type { TokenVerifyFailure } from "@telegram-harness/shared";
import type { Deps } from "../deps.js";
import { nowIso } from "../deps.js";
import { resolveToken } from "../services/tokens.js";

// First-connection helpers for the admin screen. Nothing here sends, edits or deletes in Telegram:
// the only upstream call is getMe (a read). Responses never contain the pasted token.

export type SetupStage = "connect_bot" | "add_channel" | "first_draft" | "ready";

interface BotIdentity {
  username: string;
  firstName: string;
  verified: "live" | "dry-run";
}

class SetupFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly userMessage: string,
    readonly fix: string,
  ) {
    super(code);
  }
}

async function verifyToken(deps: Deps, token: string): Promise<BotIdentity> {
  let me: { id?: number; is_bot?: boolean; username?: string; first_name?: string };
  try {
    me = await deps.telegram.call(token, "getMe", {});
  } catch (error) {
    const raw = redactSecrets(error instanceof Error ? error.message : String(error), [token]);
    const kind: TokenVerifyFailure = classifyGetMeFailure(raw);
    const text = VERIFY_MESSAGES[kind];
    throw new SetupFailure(kind === "unauthorized" ? 400 : kind === "network_disabled" ? 409 : 502, `token_${kind}`, text.message, text.fix);
  }
  if (!me || me.is_bot !== true || typeof me.username !== "string") {
    const text = VERIFY_MESSAGES.not_a_bot;
    throw new SetupFailure(400, "token_not_a_bot", text.message, text.fix);
  }
  return { username: me.username, firstName: me.first_name ?? me.username, verified: deps.telegram.mode === "live" ? "live" : "dry-run" };
}

function failure(c: { json: (body: unknown, status?: number) => Response }, error: SetupFailure): Response {
  return c.json({ success: false, error: error.code, message: error.userMessage, fix: error.fix }, error.status as 400);
}

export function mountSetup(app: Hono, deps: Deps): void {
  app.get("/api/setup/status", async (c) => {
    const bots = await deps.repo.listBots();
    const channels = bots.length > 0 ? await deps.repo.listChannels() : [];
    const drafts = channels.length > 0 ? await deps.repo.listDrafts({ limit: 1 }) : [];
    const stage: SetupStage = bots.length === 0 ? "connect_bot" : channels.length === 0 ? "add_channel" : drafts.length === 0 ? "first_draft" : "ready";
    return c.json({
      success: true,
      data: {
        stage,
        telegramMode: deps.telegram.mode,
        canStoreToken: deps.secrets.persistent === true,
        bots: bots.map((bot) => ({ id: bot.id, name: bot.name, tokenEnvName: bot.tokenEnvName })),
        channelCount: channels.length,
      },
    });
  });

  // Checks a pasted token and reports who it belongs to. Stores nothing.
  app.post("/api/setup/token/check", async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!isRecord(body) || typeof body.token !== "string") return c.json({ success: false, error: "invalid_body", message: "トークンが送られていません。", fix: "入力欄に貼り付けてからもう一度押してください。" }, 400);
    const format = checkBotTokenInput(body.token);
    if (!format.ok) return c.json({ success: false, error: `token_${format.code}`, message: format.message, fix: format.fix }, 400);
    try {
      const bot = await verifyToken(deps, format.token);
      return c.json({ success: true, data: { ...bot, tokenEnvName: suggestTokenEnvName(bot.username) } });
    } catch (error) {
      if (error instanceof SetupFailure) return failure(c, error);
      throw error;
    }
  });

  // Verifies the token, keeps it in the secret store (never in the database), and registers the bot.
  // Without a durable secret store it refuses and names the secret to set instead (tokenEnvName path below).
  app.post("/api/setup/token", async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!isRecord(body)) return c.json({ success: false, error: "invalid_body", message: "入力が読み取れませんでした。", fix: "もう一度試してください。" }, 400);
    try {
      let token: string;
      let tokenEnvName: string;
      if (typeof body.tokenEnvName === "string" && typeof body.token !== "string") {
        // The operator already set the secret by name (wrangler secret put ...). Verify it and register.
        tokenEnvName = body.tokenEnvName;
        const nameError = validateTokenEnvName(tokenEnvName);
        if (nameError) throw new SetupFailure(400, nameError, "シークレット名の形式が違います。", "TELEGRAM_BOT_TOKEN_ の後ろに英大文字と数字だけを続けてください（例: TELEGRAM_BOT_TOKEN_MAIN）。");
        try {
          token = await resolveToken(deps.env, tokenEnvName, deps.secrets);
        } catch {
          throw new SetupFailure(404, "secret_not_found", `${tokenEnvName} がまだ設定されていません。`, `先に「wrangler secret put ${tokenEnvName}」でトークンを設定し、反映（デプロイ）してから押してください。`);
        }
      } else if (typeof body.token === "string") {
        const format = checkBotTokenInput(body.token);
        if (!format.ok) throw new SetupFailure(400, `token_${format.code}`, format.message, format.fix);
        token = format.token;
        if (deps.secrets.persistent !== true) {
          const name = suggestTokenEnvName("MAIN");
          throw new SetupFailure(409, "secret_store_not_persistent", "この環境は画面からトークンを保存できません。", `トークンは画面に保存せず、環境のシークレットに入れます。「wrangler secret put ${name}」を実行して反映（デプロイ）したあと、シークレット名を入れて「登録する」を押してください。`);
        }
        tokenEnvName = ""; // chosen after getMe, from the username
      } else {
        throw new SetupFailure(400, "invalid_body", "トークンが送られていません。", "入力欄に貼り付けてからもう一度押してください。");
      }
      const identity = await verifyToken(deps, token);
      if (tokenEnvName === "") {
        tokenEnvName = suggestTokenEnvName(identity.username);
        const clash = (await deps.repo.listBots()).find((bot) => bot.tokenEnvName === tokenEnvName);
        if (clash && clash.name !== `@${identity.username}`) {
          throw new SetupFailure(409, "secret_name_taken", `${tokenEnvName} は別の Bot（${clash.name}）が使っています。`, "別のユーザー名の Bot です。上書きを防ぐため保存しませんでした。シークレット名を自分で決めて登録してください。");
        }
        await deps.secrets.put(tokenEnvName, token);
      }
      const existing = (await deps.repo.listBots()).find((bot) => bot.tokenEnvName === tokenEnvName);
      if (existing) return c.json({ success: true, data: { bot: existing, ...identity, tokenEnvName, alreadyRegistered: true } });
      const stamp = nowIso(deps);
      const bot = { id: crypto.randomUUID(), name: `@${identity.username}`, tokenEnvName, createdAt: stamp, updatedAt: stamp };
      await deps.repo.insertBot(bot);
      return c.json({ success: true, data: { bot, ...identity, tokenEnvName, alreadyRegistered: false } }, 201);
    } catch (error) {
      if (error instanceof SetupFailure) return failure(c, error);
      throw error;
    }
  });
}
