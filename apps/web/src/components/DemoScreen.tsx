import type { ReactNode } from "react";
import { checkBotTokenInput } from "@telegram-harness/shared/token-check";
import { DEMO_STATES, demoState } from "../lib/demo-states";
import { ConnectBotView } from "./ConnectBotView";
import { NextStepCard } from "./NextStepCard";

/** One mock state of the first-connection flow. No server env, no network, inert buttons. */
export function DemoScreen({ id }: { id?: string }): ReactNode {
  const state = demoState(id);
  const showConnect = state.stage === "connect_bot" || state.server.kind === "connected";
  return (
    <main style={{ maxWidth: 900, margin: "32px auto", padding: "0 20px 64px" }}>
      <p style={{ letterSpacing: "0.08em", textTransform: "uppercase", fontSize: 12 }}>Telegram Harness / demo（モック）</p>
      <nav aria-label="状態の切り替え" style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "8px 0 16px" }}>
        {DEMO_STATES.map((s) => (
          <a key={s.id} href={`/demo?state=${s.id}`} aria-current={s.id === state.id ? "page" : undefined} style={{ padding: "4px 10px", border: "1px solid #1c1915", background: s.id === state.id ? "#1c1915" : "#fff", color: s.id === state.id ? "#f4f1ea" : "#1c1915", textDecoration: "none", fontSize: 13 }}>
            {s.label}
          </a>
        ))}
      </nav>
      <p data-demo-explain style={{ background: "#fffbea", border: "1px solid #e6d9a8", padding: "8px 12px" }}>この状態: {state.explain}</p>
      <h1 style={{ fontWeight: 500, fontSize: 32, margin: "12px 0" }}>{state.stage === "connect_bot" ? "はじめに、Bot をつなぎます" : "承認キュー"}</h1>
      <NextStepCard stage={state.stage} botName={state.botName} />
      {showConnect ? (
        <ConnectBotView
          value={state.value}
          check={checkBotTokenInput(state.value)}
          server={state.server}
          reveal
          inputProps={{ defaultValue: state.value, readOnly: true }}
        />
      ) : null}
    </main>
  );
}
