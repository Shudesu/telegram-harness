// Copy and state for the first-connection screen. Pure data: the demo, the tests and the real page share it.
import type { TokenCheck } from "@telegram-harness/shared/token-check";

export type SetupStage = "connect_bot" | "add_channel" | "first_draft" | "ready";

/** Slots for the figure and video that T-559 produces. null renders a labelled placeholder, never a broken image. */
export const SETUP_MEDIA: { figure: string | null; video: string | null } = { figure: null, video: null };

export const BOTFATHER_STEPS: ReadonlyArray<{ title: string; body: string }> = [
  { title: "Telegram で @BotFather を開く", body: "検索に「BotFather」と入れ、名前の横に青い認証マークが付いている公式のものを選びます。" },
  { title: "/newbot と送る", body: "表示名（自由）と、ユーザー名（bot で終わる英数字と _、5〜32文字）を順に答えます。ユーザー名はあとから変えられません。" },
  { title: "返ってきたトークンをコピー", body: "「Use this token to access the HTTP API:」の下の1行です。パスワードと同じ扱いで、人に見せないでください。" },
];

export const BOTFATHER_SOURCES: ReadonlyArray<{ label: string; url: string }> = [
  { label: "Telegram 公式: BotFather と新しい Bot の作り方", url: "https://core.telegram.org/bots/features#creating-a-new-bot" },
  { label: "Telegram 公式: トークンの形", url: "https://core.telegram.org/bots/api#authorizing-your-bot" },
];

export interface NextAction {
  title: string;
  body: string;
  /** Where the single button goes. null when the step is done in Telegram, not here. */
  href: string | null;
  label: string;
}

/** Exactly one next thing per stage. */
export function nextAction(stage: SetupStage, botName?: string): NextAction {
  const who = botName ? `${botName} を` : "Bot を";
  switch (stage) {
    case "connect_bot":
      return { title: "まず Bot のトークンを貼り付けます", body: "BotFather でもらったトークンを下の入力欄に貼るだけで接続できます。", href: "#token", label: "入力欄へ" };
    case "add_channel":
      return {
        title: "次は、投稿先のチャンネルに Bot を入れます",
        body: `Telegram のチャンネル設定 → 管理者 → 管理者を追加 で ${who}選び、「メッセージの投稿」権限をオンにします。そのあとチャンネルを登録します。`,
        href: "#channel",
        label: "チャンネルを登録する",
      };
    case "first_draft":
      return { title: "最初の下書きを作ります", body: "下書きは承認するまで Telegram に届きません。まずは1本、承認待ちに入れてみましょう。", href: "#draft", label: "下書きを書く" };
    case "ready":
      return { title: "準備ができています", body: "承認待ちを確認して、承認 → 公開の順に進めます。", href: "#queue", label: "承認キューを見る" };
  }
}

export type ConnectState =
  | { kind: "idle" }
  | { kind: "error"; message: string; fix: string; code: string }
  | { kind: "needs_secret"; tokenEnvName: string; message: string; fix: string }
  | { kind: "connected"; username: string; verified: "live" | "dry-run"; tokenEnvName: string };

export const SECRET_SET_COMMAND = (name: string): string => `wrangler secret put ${name}`;

/** What the field itself says right now, derived from the live format check. */
export function fieldHint(value: string, check: TokenCheck): { tone: "neutral" | "ok" | "warn"; text: string } {
  if (value.trim().length === 0) return { tone: "neutral", text: "貼り付けると、その場で形式を確認します。" };
  if (check.ok) return { tone: "ok", text: check.normalized ? "形式は正しいです（前後の空白や引用符は自動で取り除きます）。「接続する」で Telegram に確認します。" : "形式は正しいです。「接続する」で Telegram に確認します。" };
  return { tone: "warn", text: `${check.message}${check.fix}` };
}

export const DEMO_STATE_IDS = [
  "empty",
  "typing-url",
  "typing-username",
  "typing-ok",
  "rejected",
  "network-off",
  "needs-secret",
  "connected-dry-run",
  "connected-live",
  "add-channel",
  "first-draft",
  "ready",
] as const;
export type DemoStateId = (typeof DEMO_STATE_IDS)[number];
