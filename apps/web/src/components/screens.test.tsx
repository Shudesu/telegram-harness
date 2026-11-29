import { renderToStaticMarkup } from "react-dom/server";
import { checkBotTokenInput } from "@telegram-harness/shared/token-check";
import { describe, expect, it } from "vitest";
import { DEMO_STATES } from "../lib/demo-states";
import { ConnectBotView } from "./ConnectBotView";
import { DemoScreen } from "./DemoScreen";
import { NextStepCard } from "./NextStepCard";

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("DemoScreen: every state renders", () => {
  for (const state of DEMO_STATES) {
    it(`${state.id}: explains itself, offers one next action, and shows the state switcher`, () => {
      const html = renderToStaticMarkup(<DemoScreen id={state.id} />);
      expect(html).toContain(state.explain);
      expect(count(html, 'data-primary="next"')).toBe(1);
      expect(count(html, "/demo?state=")).toBe(DEMO_STATES.length);
      expect(html).toContain('aria-current="page"');
    });
  }
});

describe("ConnectBotView", () => {
  const render = (value: string, server = { kind: "idle" } as Parameters<typeof ConnectBotView>[0]["server"], pending = false) =>
    renderToStaticMarkup(<ConnectBotView value={value} check={checkBotTokenInput(value)} server={server} pending={pending} inputProps={{ defaultValue: "" }} />);

  it("puts the how-to and the input side by side, with slots for the figure and video", () => {
    const html = render("");
    expect(html.indexOf('data-pane="how"')).toBeLessThan(html.indexOf('data-pane="paste"'));
    expect(html).toContain('data-slot="figure"');
    expect(html).toContain('data-slot="video"');
    expect(html).toContain("@BotFather");
    expect(html).toContain("https://core.telegram.org/bots/features#creating-a-new-bot");
  });

  it("disables the connect button until the format is right, then enables it", () => {
    expect(render("")).toMatch(/<button[^>]*disabled[^>]*data-primary="connect"|data-primary="connect"[^>]*disabled/);
    expect(render("@my_shop_bot")).toContain("ユーザー名");
    expect(render("123456:ABC-def")).not.toMatch(/<button[^>]*disabled[^>]*>接続する/);
  });

  it("masks the input by default and shows a busy label while asking Telegram", () => {
    expect(render("123456:ABC-def")).toContain('type="password"');
    expect(render("123456:ABC-def", { kind: "idle" }, true)).toContain("Telegram に確認中");
  });

  it("shows the secret command (name only) when the environment cannot store the token", () => {
    const html = render("123456:ABC-def", { kind: "needs_secret", tokenEnvName: "TELEGRAM_BOT_TOKEN_MAIN", message: "m", fix: "f" });
    expect(html).toContain("wrangler secret put TELEGRAM_BOT_TOKEN_MAIN");
    expect(html).not.toContain("123456:ABC-def</code>");
  });

  it("marks errors as alerts and success as status", () => {
    expect(render("1:a", { kind: "error", code: "token_unauthorized", message: "m", fix: "f" })).toContain('role="alert"');
    expect(render("1:a", { kind: "connected", username: "my_shop_bot", verified: "live", tokenEnvName: "X" })).toContain("@my_shop_bot につながりました");
  });
});

describe("NextStepCard", () => {
  it("marks the current step and earlier ones as done", () => {
    const html = renderToStaticMarkup(<NextStepCard stage="first_draft" botName="@b" />);
    expect(html).toContain('aria-current="step"');
    expect(count(html, "✓ ")).toBe(2);
  });
});
