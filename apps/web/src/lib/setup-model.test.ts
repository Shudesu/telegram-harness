import { checkBotTokenInput } from "@telegram-harness/shared/token-check";
import { describe, expect, it } from "vitest";
import { DEMO_STATES, demoState } from "./demo-states";
import { DEMO_STATE_IDS, fieldHint, nextAction } from "./setup-model";
import type { SetupStage } from "./setup-model";

const STAGES: SetupStage[] = ["connect_bot", "add_channel", "first_draft", "ready"];

describe("nextAction", () => {
  it("gives exactly one titled action with a target for every stage", () => {
    for (const stage of STAGES) {
      const action = nextAction(stage, "@my_shop_bot");
      expect(action.title.length).toBeGreaterThan(5);
      expect(action.href).toMatch(/^#/);
      expect(action.label.length).toBeGreaterThan(0);
    }
  });

  it("names the bot when it tells you to add it to the channel", () => {
    expect(nextAction("add_channel", "@my_shop_bot").body).toContain("@my_shop_bot");
    expect(nextAction("add_channel").body).toContain("Bot を");
  });
});

describe("fieldHint", () => {
  it("is neutral when empty, ok when valid, and warns with the reason and the fix otherwise", () => {
    expect(fieldHint("", checkBotTokenInput("")).tone).toBe("neutral");
    expect(fieldHint("1:a", checkBotTokenInput("1:a")).tone).toBe("ok");
    const warn = fieldHint("@x_bot", checkBotTokenInput("@x_bot"));
    expect(warn.tone).toBe("warn");
    expect(warn.text).toContain("ユーザー名");
    expect(warn.text).toContain("BotFather");
  });
});

describe("demo states", () => {
  it("cover every declared id exactly once", () => {
    expect(DEMO_STATES.map((s) => s.id).sort()).toEqual([...DEMO_STATE_IDS].sort());
  });

  it("fall back to the first state for an unknown id", () => {
    expect(demoState("nope").id).toBe("empty");
    expect(demoState(undefined).id).toBe("empty");
  });

  it("only use made-up token values", () => {
    for (const s of DEMO_STATES) expect(s.value === "" || /SAMPLE|^@/.test(s.value)).toBe(true);
  });
});
