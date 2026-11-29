import type { ConnectState, DemoStateId, SetupStage } from "./setup-model";

// Mock data for /demo. Values are made up and are not credentials.
const SAMPLE = "123456:SAMPLE-not-a-real-token-0123456789ab";

export interface DemoState {
  id: DemoStateId;
  label: string;
  explain: string;
  stage: SetupStage;
  value: string;
  server: ConnectState;
  botName?: string;
}

export const DEMO_STATES: ReadonlyArray<DemoState> = [
  { id: "empty", label: "初めて開いた", explain: "ログイン直後。未接続なので、接続画面だけが出る。", stage: "connect_bot", value: "", server: { kind: "idle" } },
  { id: "typing-url", label: "URL ごと貼った", explain: "入力した瞬間に、何が違うかが出る。ボタンは押せない。", stage: "connect_bot", value: `https://api.telegram.org/bot${SAMPLE}/getMe`, server: { kind: "idle" } },
  { id: "typing-username", label: "ユーザー名を貼った", explain: "@…bot を貼る人が多い。トークンと違うことを伝える。", stage: "connect_bot", value: "@my_shop_bot", server: { kind: "idle" } },
  { id: "typing-ok", label: "形式が正しい", explain: "形式は正しい。次は Telegram に確認する。", stage: "connect_bot", value: SAMPLE, server: { kind: "idle" } },
  {
    id: "rejected", label: "Telegram が拒否", explain: "形式は合っているが Telegram が受け付けない（欠け・別の Bot・取り消し済み）。", stage: "connect_bot", value: SAMPLE,
    server: { kind: "error", code: "token_unauthorized", message: "Telegram がこのトークンを受け付けませんでした。", fix: "文字が1つ欠けた・違うBotのトークン・BotFather で取り消し済み、のどれかです。BotFather で /mybots → Bot を選ぶ → API Token で今のトークンを確認してください。" },
  },
  {
    id: "network-off", label: "dry-run（問い合わせ不可）", explain: "ネットワークを許可していない環境。形式だけ確認したと伝える。", stage: "connect_bot", value: SAMPLE,
    server: { kind: "error", code: "token_network_disabled", message: "この環境は Telegram に問い合わせない設定（dry-run）です。形式だけ確認しました。", fix: "本番で確認するには TELEGRAM_ALLOW_NETWORK=true で起動した環境で、もう一度貼り付けてください。" },
  },
  {
    id: "needs-secret", label: "画面から保存できない環境", explain: "Cloudflare Workers などの本番。トークンは画面に保存せず、シークレット名で登録する。", stage: "connect_bot", value: SAMPLE,
    server: { kind: "needs_secret", tokenEnvName: "TELEGRAM_BOT_TOKEN_MAIN", message: "この環境は画面からトークンを保存できません。", fix: "トークンは画面に保存せず、環境のシークレットに入れます。コマンドを実行して反映（デプロイ）したあと、「登録する」を押してください。" },
  },
  { id: "connected-dry-run", label: "接続できた（dry-run）", explain: "接続の確認。dry-run であることを明記する。", stage: "add_channel", value: SAMPLE, server: { kind: "connected", username: "harness_dry_run_bot", verified: "dry-run", tokenEnvName: "TELEGRAM_BOT_TOKEN_HARNESSDRYRUNBOT" }, botName: "@harness_dry_run_bot" },
  { id: "connected-live", label: "接続できた（本番）", explain: "Telegram が確認した。次にやることを1つだけ出す。", stage: "add_channel", value: SAMPLE, server: { kind: "connected", username: "my_shop_bot", verified: "live", tokenEnvName: "TELEGRAM_BOT_TOKEN_MYSHOPBOT" }, botName: "@my_shop_bot" },
  { id: "add-channel", label: "次: チャンネル登録", explain: "接続後に再訪した時の表示。", stage: "add_channel", value: "", server: { kind: "idle" }, botName: "@my_shop_bot" },
  { id: "first-draft", label: "次: 最初の下書き", explain: "チャンネル登録の次。", stage: "first_draft", value: "", server: { kind: "idle" }, botName: "@my_shop_bot" },
  { id: "ready", label: "準備完了", explain: "以降は通常の承認キュー。", stage: "ready", value: "", server: { kind: "idle" }, botName: "@my_shop_bot" },
];

export function demoState(id: string | undefined): DemoState {
  return DEMO_STATES.find((state) => state.id === id) ?? DEMO_STATES[0]!;
}
