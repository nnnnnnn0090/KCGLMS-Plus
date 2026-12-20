/**
 * 失敗しても画面は動き続ける処理（通信・保存など）の失敗を、ブラウザの開発者ツールに残す。
 *
 * - どこにも送信しない。コンソールに出すだけ
 * - エラーの名前とメッセージだけを出す。スタックや応答の本文は出さない
 * - 開発ビルドでは console.warn、配布ビルドでは console.debug（開発者ツールの「詳細」表示でだけ見える）
 */

type FailureArea = 'community' | 'sync' | 'notice' | 'survey' | 'install';

/** メッセージが長すぎるときに切る文字数 */
const MAX_DETAIL_LENGTH = 200;

/** エラーを 1 行の短い説明にする（名前とメッセージだけ。長いものは切る） */
export function describeFailure(error: unknown): string {
  const text =
    error instanceof Error
      ? error.message
        ? `${error.name}: ${error.message}`
        : error.name
      : String(error);
  return text.length > MAX_DETAIL_LENGTH ? `${text.slice(0, MAX_DETAIL_LENGTH)}…` : text;
}

/** `action` には何をしようとして失敗したかを短く書く（例: 'health check'） */
export function reportFailure(area: FailureArea, action: string, error: unknown): void {
  const message = `[kcg-portal] ${area}: ${action} failed`;
  const detail = describeFailure(error);
  if (import.meta.env?.DEV) console.warn(message, detail);
  else console.debug(message, detail);
}
