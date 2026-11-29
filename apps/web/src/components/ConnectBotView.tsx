import type { InputHTMLAttributes, ReactNode } from "react";
import type { TokenCheck } from "@telegram-harness/shared/token-check";
import { BOTFATHER_SOURCES, BOTFATHER_STEPS, SECRET_SET_COMMAND, SETUP_MEDIA, fieldHint } from "../lib/setup-model";
import type { ConnectState } from "../lib/setup-model";
import { buttonStyle, cardStyle, fieldStyle, toneColor } from "../lib/ui";

// Presentational only (no hooks, no data fetching) so the real form, the demo and the tests render the same markup.

function MediaSlot({ kind, src }: { kind: "figure" | "video"; src: string | null }): ReactNode {
  if (src && kind === "figure") return <figure data-slot="figure" style={{ margin: "12px 0" }}><img src={src} alt="BotFather でトークンをコピーするまでの画面" style={{ maxWidth: "100%" }} /></figure>;
  if (src) return <video data-slot="video" src={src} controls style={{ maxWidth: "100%" }} />;
  return (
    <div data-slot={kind} data-empty="true" style={{ border: "1px dashed #cfc6b8", padding: 10, margin: "8px 0", fontSize: 13, color: "#6b6357" }}>
      {kind === "figure" ? "図解を入れる場所（BotFather の画面つき）" : "動画を入れる場所（90秒の手順動画）"}
    </div>
  );
}

export interface ConnectBotViewProps {
  /** Props for the token input: the real form passes value/onChange, the demo passes defaultValue. */
  inputProps: InputHTMLAttributes<HTMLInputElement>;
  /** Live format check of the current input. */
  check: TokenCheck;
  value: string;
  server: ConnectState;
  pending?: boolean;
  reveal?: boolean;
  onReveal?: (next: boolean) => void;
  /** Form wiring. Omitted in the demo, where the buttons are inert. */
  action?: (formData: FormData) => void;
  secretAction?: (formData: FormData) => void;
  /** A failed 登録する attempt, shown inside the needs_secret card so the form stays usable. */
  secretError?: ConnectState;
  media?: { figure: string | null; video: string | null };
}

export function ConnectBotView(props: ConnectBotViewProps): ReactNode {
  const { inputProps, check, value, server, pending, reveal, onReveal, action, secretAction, secretError } = props;
  const media = props.media ?? SETUP_MEDIA;
  const hint = fieldHint(value, check);
  const blocked = value.trim().length === 0 || !check.ok || pending === true;
  return (
    <section id="token" aria-labelledby="connect-title" style={{ marginTop: 20 }}>
      <h2 id="connect-title" style={{ marginBottom: 4 }}>Bot をつなぐ</h2>
      <p style={{ marginTop: 0, color: "#6b6357" }}>所要時間の目安は2分です。左でトークンをもらい、右に貼り付けます。</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16, alignItems: "start" }}>
        <div data-pane="how" style={cardStyle}>
          <h3 style={{ marginTop: 0 }}>① トークンをもらう（Telegram アプリ）</h3>
          <ol style={{ paddingLeft: 20, margin: 0 }}>
            {BOTFATHER_STEPS.map((step) => (
              <li key={step.title} style={{ marginBottom: 8 }}>
                <strong>{step.title}</strong>
                <div style={{ fontSize: 14 }}>{step.body}</div>
              </li>
            ))}
          </ol>
          <MediaSlot kind="figure" src={media.figure} />
          <MediaSlot kind="video" src={media.video} />
          <p style={{ fontSize: 12, margin: 0 }}>
            {BOTFATHER_SOURCES.map((source) => (
              <a key={source.url} href={source.url} target="_blank" rel="noreferrer" style={{ marginRight: 12 }}>{source.label}</a>
            ))}
          </p>
        </div>

        <form data-pane="paste" action={action} style={{ ...cardStyle, display: "grid", gap: 10 }}>
          <h3 style={{ margin: 0 }}>② ここに貼り付ける</h3>
          <label htmlFor="bot-token">
            Bot のトークン
            <input id="bot-token" name="token" type={reveal ? "text" : "password"} autoComplete="off" spellCheck={false} placeholder="123456789:AA…" aria-describedby="token-hint" aria-invalid={value.trim().length > 0 && !check.ok} {...inputProps} style={fieldStyle} />
          </label>
          {onReveal ? (
            <label style={{ fontSize: 13 }}>
              <input type="checkbox" checked={reveal === true} onChange={(event) => onReveal(event.target.checked)} /> 入力を表示する（まわりに人がいないとき）
            </label>
          ) : null}
          <p id="token-hint" role="status" data-tone={hint.tone} style={{ margin: 0, fontSize: 14, color: toneColor[hint.tone] }}>{hint.text}</p>
          <button type="submit" disabled={blocked} data-primary="connect" style={{ ...buttonStyle, opacity: blocked ? 0.5 : 1 }}>
            {pending ? "Telegram に確認中…" : "接続する"}
          </button>
          <p style={{ fontSize: 12, margin: 0, color: "#6b6357" }}>貼ったトークンは画面に保存しません。確認のために Telegram へ1回だけ問い合わせ（getMe）、サーバーのシークレットに入れます。</p>
        </form>
        {/* Sibling of the paste form: the register form inside the result must not be nested in it. */}
        <div style={{ gridColumn: "1 / -1" }}><ServerResult state={server} secretAction={secretAction} secretError={secretError} /></div>
      </div>
    </section>
  );
}

export function ServerResult({ state, secretAction, secretError }: { state: ConnectState; secretAction?: (formData: FormData) => void; secretError?: ConnectState }): ReactNode {
  if (state.kind === "idle") return null;
  if (state.kind === "error") {
    return (
      <div role="alert" data-result="error" data-code={state.code} style={{ border: "1px solid #e3b3a8", background: "#fdf3f0", padding: 10 }}>
        <strong style={{ color: toneColor.warn }}>{state.message}</strong>
        <div style={{ fontSize: 14 }}>{state.fix}</div>
      </div>
    );
  }
  if (state.kind === "connected") {
    return (
      <div role="status" data-result="connected" style={{ border: "1px solid #b7d9c2", background: "#f1faf4", padding: 10 }}>
        <strong style={{ color: toneColor.ok }}>@{state.username} につながりました。</strong>
        <div style={{ fontSize: 14 }}>{state.verified === "live" ? "Telegram が確認しました。" : "dry-run の確認です（実際の Telegram には問い合わせていません）。"}</div>
      </div>
    );
  }
  return (
    <div role="alert" data-result="needs_secret" style={{ border: "1px solid #e6d9a8", background: "#fffbea", padding: 10 }}>
      <strong>{state.message}</strong>
      <div style={{ fontSize: 14 }}>{state.fix}</div>
      <pre style={{ background: "#1c1915", color: "#f4f1ea", padding: 8, overflowX: "auto", margin: "8px 0" }}><code>{SECRET_SET_COMMAND(state.tokenEnvName)}</code></pre>
      <div style={{ fontSize: 13 }}>コマンドの後にトークンを聞かれるので、そこに貼ります（コマンドの一部には書きません）。</div>
      {secretError && secretError.kind === "error" ? (
        <div role="alert" data-result="error" data-code={secretError.code} style={{ marginTop: 8 }}>
          <strong style={{ color: toneColor.warn }}>{secretError.message}</strong> <span style={{ fontSize: 14 }}>{secretError.fix}</span>
        </div>
      ) : null}
      {secretAction ? (
        <form action={secretAction} style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input name="tokenEnvName" defaultValue={state.tokenEnvName} aria-label="シークレット名" style={{ ...fieldStyle, marginTop: 0 }} />
          <button type="submit" style={buttonStyle}>登録する</button>
        </form>
      ) : (
        <button type="button" style={{ ...buttonStyle, marginTop: 8 }} data-primary="register">設定したので登録する</button>
      )}
    </div>
  );
}
