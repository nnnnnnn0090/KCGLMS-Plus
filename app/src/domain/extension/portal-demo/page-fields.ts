/**
 * API ではなくポータルの HTML に書かれている値の、デモでの値。
 * ページのフックが読み込み中の HTML をこれに書き換えるので、拡張の画面もオリジナルの画面も
 * 同じページの値を読む。
 */

import { SENDERS } from './news-seeds';

/**
 * 架空の利用者 ID。本物は 4 桁の数字で、ページの `#userId` と休講などの行の `userId` が同じ。
 * 休講の画面は、これに `_isRishu` を付けた印で自分の授業に絞る。
 */
export const DEMO_USER = '9001';

export const DEMO_PAGE_FIELDS = {
  /** ヘッダーの名前 */
  profileName: 'デモ 学生さん',
  /** お知らせへの返信を使える（`#canAccessNewsReply`） */
  canAccessNewsReply: '1',
  /** 利用者 ID（`#userId`） */
  userId: DEMO_USER,
  /**
   * お知らせ一覧の「配信元で選択」の選択肢（`input[name="sender"]`）。本物は利用者ごとに違うので、
   * 架空のお知らせの配信元に合わせる。カテゴリと重要度の選択肢は本物と同じなので書き換えない。
   */
  newsSenders: SENDERS,
} as const;
