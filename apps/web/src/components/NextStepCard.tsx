import type { ReactNode } from "react";
import { nextAction } from "../lib/setup-model";
import type { SetupStage } from "../lib/setup-model";
import { buttonStyle } from "../lib/ui";

const STAGES: ReadonlyArray<{ id: SetupStage; label: string }> = [
  { id: "connect_bot", label: "Bot をつなぐ" },
  { id: "add_channel", label: "チャンネルを登録" },
  { id: "first_draft", label: "最初の下書き" },
  { id: "ready", label: "運用開始" },
];

/** Progress strip plus the one next thing to do. */
export function NextStepCard({ stage, botName }: { stage: SetupStage; botName?: string }): ReactNode {
  const action = nextAction(stage, botName);
  const index = STAGES.findIndex((s) => s.id === stage);
  return (
    <section aria-label="次にやること" data-stage={stage} style={{ background: "#fff", border: "1px solid #1c1915", padding: 14, marginTop: 16 }}>
      <ol style={{ display: "flex", gap: 8, listStyle: "none", padding: 0, margin: "0 0 10px", flexWrap: "wrap", fontSize: 13 }}>
        {STAGES.map((s, i) => (
          <li key={s.id} aria-current={i === index ? "step" : undefined} style={{ opacity: i <= index ? 1 : 0.45, fontWeight: i === index ? 700 : 400 }}>
            {i < index ? "✓ " : `${i + 1}. `}{s.label}
          </li>
        ))}
      </ol>
      <strong>{action.title}</strong>
      <p style={{ margin: "4px 0 10px" }}>{action.body}</p>
      {action.href ? <a href={action.href} data-primary="next" style={{ ...buttonStyle, textDecoration: "none", display: "inline-block" }}>{action.label}</a> : null}
    </section>
  );
}
