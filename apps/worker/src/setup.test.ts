import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MemoryRepo } from "@telegram-harness/db";
import type { TelegramCall, TelegramClient, TelegramMode } from "@telegram-harness/telegram-sdk";
import { EnvSecretStore } from "@telegram-harness/user-account";
import { FileSecretStore } from "@telegram-harness/user-account/file";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";

// Made-up token shape. Not a credential.
const TOKEN = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11";

class ScriptedTelegram implements TelegramClient {
  readonly calls: TelegramCall[] = [];
  constructor(
    readonly mode: TelegramMode,
    private readonly getMe: () => unknown,
  ) {}
  async call<T>(_token: string, method: string, body: Record<string, unknown>): Promise<T> {
    this.calls.push({ method, body });
    return this.getMe() as T;
  }
}

const ok = () => ({ id: 123456, is_bot: true, username: "My_Shop_bot", first_name: "My Shop" });

function build(telegram: TelegramClient, persistent: boolean, extraEnv: Record<string, string> = {}) {
  const env: Record<string, string | undefined> = { API_KEY: "test-api-key", TELEGRAM_WEBHOOK_SECRET: "hook", ...extraEnv };
  const secrets = persistent ? new FileSecretStore(join(mkdtempSync(join(tmpdir(), "tg-setup-")), "s.json"), env) : new EnvSecretStore(env);
  // EnvSecretStore is intentionally not persistent: put() lives in memory only.
  return { app: createApp({ repo: new MemoryRepo(), telegram, env, secrets }), env, secrets };
}

async function post(app: ReturnType<typeof createApp>, path: string, body: unknown) {
  return app.request(path, { method: "POST", headers: { authorization: "Bearer test-api-key", "content-type": "application/json" }, body: JSON.stringify(body) });
}
const get = (app: ReturnType<typeof createApp>, path: string) => app.request(path, { headers: { authorization: "Bearer test-api-key" } });

describe("setup status", () => {
  it("requires the API key", async () => {
    const { app } = build(new ScriptedTelegram("live", ok), true);
    expect((await app.request("/api/setup/status")).status).toBe(401);
    expect((await app.request("/api/setup/token/check", { method: "POST", body: "{}" })).status).toBe(401);
  });

  it("walks connect_bot → add_channel → first_draft → ready", async () => {
    const { app } = build(new ScriptedTelegram("live", ok), true);
    const stage = async () => ((await (await get(app, "/api/setup/status")).json()) as { data: { stage: string } }).data.stage;
    expect(await stage()).toBe("connect_bot");
    const saved = await post(app, "/api/setup/token", { token: TOKEN });
    expect(saved.status).toBe(201);
    const bot = ((await saved.json()) as { data: { bot: { id: string } } }).data.bot;
    expect(await stage()).toBe("add_channel");
    const channel = ((await (await post(app, "/api/channels", { botId: bot.id, chatId: "@shop", title: "Shop", kind: "channel" })).json()) as { data: { id: string } }).data;
    expect(await stage()).toBe("first_draft");
    await post(app, "/api/drafts", { channelId: channel.id, kind: "text", text: "hi" });
    expect(await stage()).toBe("ready");
  });
});

describe("token check", () => {
  it("returns the bot name and a suggested secret name, and stores nothing", async () => {
    const telegram = new ScriptedTelegram("live", ok);
    const { app } = build(telegram, true);
    const res = await post(app, "/api/setup/token/check", { token: `  ${TOKEN}\n` });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true, data: { username: "My_Shop_bot", verified: "live", tokenEnvName: "TELEGRAM_BOT_TOKEN_MYSHOPBOT" } });
    expect(telegram.calls.map((c) => c.method)).toEqual(["getMe"]);
    expect(((await (await get(app, "/api/bots")).json()) as { data: unknown[] }).data).toEqual([]);
  });

  it("rejects a malformed paste before any network call", async () => {
    const telegram = new ScriptedTelegram("live", ok);
    const { app } = build(telegram, true);
    const res = await post(app, "/api/setup/token/check", { token: `https://api.telegram.org/bot${TOKEN}/getMe` });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string; message: string };
    expect(body.error).toBe("token_is_url");
    expect(JSON.stringify(body)).not.toContain(TOKEN);
    expect(telegram.calls).toHaveLength(0);
  });

  it("explains a Telegram rejection in Japanese without echoing the token", async () => {
    const telegram = new ScriptedTelegram("live", () => {
      throw new Error(`telegram_getMe_failed:401:Unauthorized ${TOKEN}`);
    });
    const { app } = build(telegram, true);
    const res = await post(app, "/api/setup/token/check", { token: TOKEN });
    expect(res.status).toBe(400);
    const text = JSON.stringify(await res.json());
    expect(text).toContain("token_unauthorized");
    expect(text).toContain("受け付けませんでした");
    expect(text).not.toContain(TOKEN);
  });

  it("says the environment does not talk to Telegram when the network is off", async () => {
    const telegram = new ScriptedTelegram("disabled", () => {
      throw new Error("network_disabled");
    });
    const { app } = build(telegram, true);
    const res = await post(app, "/api/setup/token/check", { token: TOKEN });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "token_network_disabled" });
  });

  it("rejects a getMe result that is not a bot", async () => {
    const { app } = build(new ScriptedTelegram("live", () => ({ id: 1, is_bot: false, username: "someone" })), true);
    expect((await post(app, "/api/setup/token/check", { token: TOKEN })).status).toBe(400);
  });

  it("labels the dry-run answer as not live", async () => {
    const { app } = build(new ScriptedTelegram("dry-run", ok), true);
    expect(await (await post(app, "/api/setup/token/check", { token: TOKEN })).json()).toMatchObject({ data: { verified: "dry-run" } });
  });
});

describe("token save", () => {
  it("stores the token in the secret store, registers the bot by secret name, and never returns the token", async () => {
    const { app, env, secrets } = build(new ScriptedTelegram("live", ok), true);
    const res = await post(app, "/api/setup/token", { token: TOKEN });
    expect(res.status).toBe(201);
    const text = JSON.stringify(await res.json());
    expect(text).not.toContain(TOKEN);
    expect(text).toContain("TELEGRAM_BOT_TOKEN_MYSHOPBOT");
    const bots = (await (await get(app, "/api/bots")).json()) as { data: Array<{ name: string; tokenEnvName: string }> };
    expect(bots.data).toMatchObject([{ name: "@My_Shop_bot", tokenEnvName: "TELEGRAM_BOT_TOKEN_MYSHOPBOT" }]);
    expect(JSON.stringify(bots)).not.toContain(TOKEN);
    expect(await secrets.get("TELEGRAM_BOT_TOKEN_MYSHOPBOT")).toBe(TOKEN); // only the secret store holds it; the DB has the name
    expect(Object.values(env)).not.toContain(TOKEN);
  });

  it("is idempotent for the same bot", async () => {
    const { app } = build(new ScriptedTelegram("live", ok), true);
    await post(app, "/api/setup/token", { token: TOKEN });
    const again = await post(app, "/api/setup/token", { token: TOKEN });
    expect(again.status).toBe(200);
    expect(await again.json()).toMatchObject({ data: { alreadyRegistered: true } });
    expect(((await (await get(app, "/api/bots")).json()) as { data: unknown[] }).data).toHaveLength(1);
  });

  it("refuses to store on a non-durable secret store and points at the secret name instead", async () => {
    const { app, env } = build(new ScriptedTelegram("live", ok), false);
    const res = await post(app, "/api/setup/token", { token: TOKEN });
    expect(res.status).toBe(409);
    const text = JSON.stringify(await res.json());
    expect(text).toContain("secret_store_not_persistent");
    expect(text).toContain("wrangler secret put TELEGRAM_BOT_TOKEN_MAIN");
    expect(text).not.toContain(TOKEN);
    expect(Object.values(env)).not.toContain(TOKEN);
  });

  it("registers a bot whose secret the operator already set by name", async () => {
    const { app } = build(new ScriptedTelegram("live", ok), false, { TELEGRAM_BOT_TOKEN_MAIN: TOKEN });
    const res = await post(app, "/api/setup/token", { tokenEnvName: "TELEGRAM_BOT_TOKEN_MAIN" });
    expect(res.status).toBe(201);
    expect(JSON.stringify(await res.json())).not.toContain(TOKEN);
  });

  it("tells the operator when the named secret is not set yet, and rejects a bad name", async () => {
    const { app } = build(new ScriptedTelegram("live", ok), false);
    const missing = await post(app, "/api/setup/token", { tokenEnvName: "TELEGRAM_BOT_TOKEN_MAIN" });
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ error: "secret_not_found" });
    expect((await post(app, "/api/setup/token", { tokenEnvName: "lowercase" })).status).toBe(400);
  });

  it("does not register when Telegram rejects the token", async () => {
    const { app } = build(new ScriptedTelegram("live", () => { throw new Error("telegram_getMe_failed:401:Unauthorized"); }), true);
    expect((await post(app, "/api/setup/token", { token: TOKEN })).status).toBe(400);
    expect(((await (await get(app, "/api/bots")).json()) as { data: unknown[] }).data).toEqual([]);
  });
});
