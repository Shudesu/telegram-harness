import { describe, expect, it } from "vitest";
import { checkBotTokenInput, classifyGetMeFailure, suggestTokenEnvName } from "./token-check.js";

// Shapes only. These are made-up strings, not credentials.
const GOOD = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11";

describe("checkBotTokenInput", () => {
  it("accepts the documented shape and trims edge whitespace and quotes", () => {
    expect(checkBotTokenInput(GOOD)).toEqual({ ok: true, token: GOOD, normalized: false });
    expect(checkBotTokenInput(`  "${GOOD}"\n`)).toEqual({ ok: true, token: GOOD, normalized: true });
  });

  it.each([
    ["", "empty"],
    ["   ", "empty"],
    [`https://api.telegram.org/bot${GOOD}/getMe`, "is_url"],
    ["@my_shop_bot", "looks_like_username"],
    ["my_shop_bot", "looks_like_username"],
    [`bot${GOOD}`, "has_bot_prefix"],
    ["123456ABCDEF", "no_colon"],
    ["abc:DEF", "bad_id_part"],
    ["123456:", "bad_secret_part"],
    ["123456:AB CD", "has_inner_space"],
    ["123456:AB:CD", "bad_secret_part"],
    ["123456:AB$%", "bad_secret_part"],
    ["１２３４５６：ＡＢＣ", "full_width"],
  ])("rejects %j as %s with a Japanese message and a fix", (input, code) => {
    const result = checkBotTokenInput(input);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe(code);
      expect(result.message).toMatch(/[ぁ-んァ-ン]/);
      expect(result.fix.length).toBeGreaterThan(10);
    }
  });

  it("never repeats the pasted value in a message", () => {
    for (const input of [`https://api.telegram.org/bot${GOOD}/getMe`, `bot${GOOD}`, "123456:AB$%secretpart"]) {
      const result = checkBotTokenInput(input);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(`${result.message}${result.fix}`).not.toContain("secretpart");
    }
  });

  it("does not guess a token length, which Telegram does not document", () => {
    expect(checkBotTokenInput("1:a").ok).toBe(true);
  });
});

describe("classifyGetMeFailure", () => {
  it("maps SDK failures", () => {
    expect(classifyGetMeFailure("telegram_getMe_failed:401:Unauthorized")).toBe("unauthorized");
    expect(classifyGetMeFailure("telegram_getMe_failed:429:Too Many Requests")).toBe("rate_limited");
    expect(classifyGetMeFailure("network_disabled")).toBe("network_disabled");
    expect(classifyGetMeFailure("fetch failed")).toBe("unreachable");
    expect(classifyGetMeFailure("boom")).toBe("unknown");
  });
});

describe("suggestTokenEnvName", () => {
  it("derives a name accepted by the token env rule", () => {
    expect(suggestTokenEnvName("My_Shop_bot")).toBe("TELEGRAM_BOT_TOKEN_MYSHOPBOT");
    expect(suggestTokenEnvName("___")).toBe("TELEGRAM_BOT_TOKEN_MAIN");
    expect(suggestTokenEnvName("a".repeat(60))).toMatch(/^TELEGRAM_BOT_TOKEN_A{40}$/);
  });
});
