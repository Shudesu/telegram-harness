// Bot token paste check. Pure and browser-safe: no Node imports, so the web form and the worker share it.
//
// Telegram documents only the shape of a token: "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11"
// (https://core.telegram.org/bots/api#authorizing-your-bot). It does not state a length, so the length is
// "unknown" here and is never checked. Whether a token really works is decided only by getMe.
// Messages are for the person pasting; they never contain the pasted value.

export type TokenCheckCode =
  | "empty"
  | "is_url"
  | "has_bot_prefix"
  | "looks_like_username"
  | "full_width"
  | "no_colon"
  | "bad_id_part"
  | "bad_secret_part"
  | "has_inner_space";

export type TokenCheck =
  | { ok: true; token: string; normalized: boolean }
  | { ok: false; code: TokenCheckCode; message: string; fix: string };

const SHAPE = /^[0-9]+:[A-Za-z0-9_-]+$/;

function bad(code: TokenCheckCode, message: string, fix: string): TokenCheck {
  return { ok: false, code, message, fix };
}

/** Trim and spot the usual paste mistakes. `normalized` is true when only edge whitespace/quotes were removed. */
export function checkBotTokenInput(raw: string): TokenCheck {
  const trimmed = raw.trim().replace(/^["'`“”‘’]+|["'`“”‘’]+$/g, "").trim();
  if (trimmed.length === 0) {
    return bad("empty", "まだ入力されていません。", "BotFather が返した「Use this token to access the HTTP API:」の下の文字列を貼り付けてください。");
  }
  if (/[０-９Ａ-Ｚａ-ｚ：]/.test(trimmed)) {
    return bad("full_width", "全角の文字が混ざっています。", "半角で貼り直してください。BotFather の画面からコピーすると半角のまま貼れます。");
  }
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes("api.telegram.org")) {
    return bad("is_url", "URL が貼られています。トークンだけを貼ってください。", "URL の「bot」の直後から「/」の手前までがトークンです。BotFather のメッセージから直接コピーするのが確実です。");
  }
  if (/^@/.test(trimmed) || (/^[A-Za-z0-9_]+$/.test(trimmed) && /bot$/i.test(trimmed))) {
    return bad("looks_like_username", "Bot のユーザー名（@…bot）が入っています。欲しいのはトークンです。", "トークンは「数字:英数字の長い文字列」の形です。BotFather に /mybots → Bot を選ぶ → API Token と進むと再表示できます。");
  }
  if (/\s/.test(trimmed)) {
    return bad("has_inner_space", "途中に空白や改行があります。", "トークンは1行です。コピーし直すか、空白を消してください。");
  }
  if (/^bot[0-9]/i.test(trimmed)) {
    return bad("has_bot_prefix", "先頭に「bot」が付いています。", "URL に使う時の書き方です。先頭の「bot」を取った、数字から始まる部分だけを貼ってください。");
  }
  if (!trimmed.includes(":")) {
    return bad("no_colon", "「:」（コロン）がありません。", "トークンは「123456789:AA…」のように数字・コロン・英数字でできています。途中で切れていないか確認してください。");
  }
  const [id = "", ...rest] = trimmed.split(":");
  if (!/^[0-9]+$/.test(id)) {
    return bad("bad_id_part", "「:」より前が数字だけになっていません。", "トークンの前半は Bot の数字 ID です。先頭に余計な文字が付いていないか確認してください。");
  }
  const secret = rest.join(":");
  if (rest.length !== 1 || secret.length === 0 || !/^[A-Za-z0-9_-]+$/.test(secret)) {
    return bad("bad_secret_part", "「:」より後ろが英数字・「_」・「-」だけになっていません。", "コピーの途中で文字が欠けたか、余計な記号が入った可能性があります。貼り直してください。");
  }
  if (!SHAPE.test(trimmed)) {
    return bad("bad_secret_part", "形式が正しくありません。", "BotFather のメッセージからコピーし直してください。");
  }
  return { ok: true, token: trimmed, normalized: trimmed !== raw };
}

export type TokenVerifyFailure = "unauthorized" | "not_a_bot" | "network_disabled" | "rate_limited" | "unreachable" | "unknown";

/** Map a getMe failure (a telegram-sdk error message or code) to a plain Japanese explanation. */
export function classifyGetMeFailure(message: string): TokenVerifyFailure {
  if (message === "network_disabled") return "network_disabled";
  if (message === "not_a_bot") return "not_a_bot";
  const failed = /^telegram_getMe_failed:(\d+):/.exec(message);
  if (failed) {
    if (failed[1] === "401" || failed[1] === "404") return "unauthorized";
    if (failed[1] === "429") return "rate_limited";
    return "unknown";
  }
  if (/fetch failed|network|timeout|ENOTFOUND|ECONN/i.test(message)) return "unreachable";
  return "unknown";
}

export const VERIFY_MESSAGES: Record<TokenVerifyFailure, { message: string; fix: string }> = {
  unauthorized: {
    message: "Telegram がこのトークンを受け付けませんでした。",
    fix: "文字が1つ欠けた・違うBotのトークン・BotFather で取り消し済み、のどれかです。BotFather で /mybots → Bot を選ぶ → API Token で今のトークンを確認してください。",
  },
  not_a_bot: { message: "このトークンは Bot のものとして確認できませんでした。", fix: "BotFather で作った Bot のトークンかを確認してください。" },
  network_disabled: {
    message: "この環境は Telegram に問い合わせない設定（dry-run）です。形式だけ確認しました。",
    fix: "本番で確認するには TELEGRAM_ALLOW_NETWORK=true で起動した環境で、もう一度貼り付けてください。",
  },
  rate_limited: { message: "Telegram が一時的に混み合っています。", fix: "30秒ほど待ってから、もう一度ボタンを押してください。" },
  unreachable: { message: "Telegram に接続できませんでした。", fix: "ネットワークを確認して、もう一度ボタンを押してください。トークンは悪くない可能性が高いです。" },
  unknown: { message: "確認中に想定外のエラーが出ました。", fix: "もう一度試してください。続く場合はこのメッセージを管理者に伝えてください（トークンは伝えないでください）。" },
};

/** `TELEGRAM_BOT_TOKEN_<USERNAME>`: the secret name derived from the bot username (validateTokenEnvName: A-Z0-9, 1-40). */
export function suggestTokenEnvName(username: string): string {
  const core = username.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 40);
  return `TELEGRAM_BOT_TOKEN_${core.length > 0 ? core : "MAIN"}`;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
