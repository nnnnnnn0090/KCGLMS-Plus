/**
 * ホーム以外のページで、`portal-hooks` から届く `postMessage` を読み、ページの状態へ反映する。
 */

import { MSG } from '../../contract/messages';
import type { PortalCapturedMessage } from './types';
import { isRecord } from '../../lib/is-record';
import { isKinoMessagePayload, type KinoMessagePayload } from './messages-home';
import { parseNewsDetail, type NewsDetail } from './news';

// ─── 共通ユーティリティ ───────────────────────────────────────────────────────

/** 複数キー候補のうち最初に非空（trim 後）の値を文字列で返す */
export function pick(obj: Record<string, unknown> | null, keys: string[]): string {
  if (!obj) return '';
  for (const k of keys) {
    if (obj[k] != null && String(obj[k]).trim() !== '') return String(obj[k]);
  }
  return '';
}

/** `key` と先頭 `_` のペア（ポータル JSON の整列用）のうち、最初に非空の値がある方を返す */
export function pickUnderscore(obj: Record<string, unknown> | null, key: string): string {
  return pick(obj, [key, `_${key}`]);
}

/**
 * 休講の連絡事項。ポータルの画面は `gakuseiRenrakuJikou` を出す。
 * 無いときは、以前の名前の `biko` を読む。
 */
export function kyukoNote(row: Record<string, unknown>): string {
  return pickUnderscore(row, 'gakuseiRenrakuJikou') || pickUnderscore(row, 'biko');
}

/** 教室変更が、その日から後の授業すべてに当たるか（ポータルの画面と同じく `kyoshitsuHenkoFlg` が 2） */
export function isKyoshitsuChangeAllFollowing(row: Record<string, unknown>): boolean {
  return pickUnderscore(row, 'kyoshitsuHenkoFlg') === '2';
}

/** 届いたものが機能メッセージ（画面上部のお知らせ）なら、その中身を返す */
export function kinoFromPortalMessage(msg: PortalCapturedMessage): KinoMessagePayload | null {
  if (msg.type !== MSG.kinoMessage || msg.data === undefined) return null;
  return isKinoMessagePayload(msg.data) ? msg.data : null;
}

// ─── お知らせ詳細 ─────────────────────────────────────────────────────────

/** お知らせの詳細を受け取る。開いているお知らせ以外のものは無視する */
export function reduceNewsDetailPortalMessage(
  prev: NewsDetail | null,
  msg: PortalCapturedMessage,
  newsDetailId: string,
): NewsDetail | null {
  if (msg.type !== MSG.deliveredNewsDetail) return prev;
  const detail = parseNewsDetail(msg.data);
  if (!detail || detail.id !== String(newsDetailId)) return prev;
  return detail;
}

// ─── アンケート一覧 ─────────────────────────────────────────────────────────

type SurveyRow = Record<string, unknown>;

/** アンケート一覧の画面の内容 */
export interface SurveyPortalState {
  kinoData: KinoMessagePayload | null;
  raw: SurveyRow[] | null;
}

/** アンケート一覧の画面へ 1 通を反映する */
export function reduceSurveyPortalMessage(
  prev: SurveyPortalState,
  msg: PortalCapturedMessage,
): SurveyPortalState {
  if (msg.type === MSG.kinoMessage && msg.data !== undefined && isKinoMessagePayload(msg.data)) {
    return { ...prev, kinoData: msg.data };
  }
  if (msg.type === MSG.questionnaireInfo && Array.isArray(msg.items)) {
    return { ...prev, raw: msg.items.filter(isRecord) };
  }
  return prev;
}

// ─── 休講・補講・教室変更 ─────────────────────────────────────────────────

type KyukoRow = Record<string, unknown>;

interface KyukoPortalState {
  kinoData: KinoMessagePayload | null;
  kkRaw: KyukoRow[] | null;
  hkRaw: KyukoRow[] | null;
  kcRaw: KyukoRow[] | null;
  rishuToken: string;
  rishuReady: boolean;
}

function firstRishuToken(items: KyukoRow[]): string {
  for (const row of items) {
    const uid = row?.userId != null ? String(row.userId).trim() : '';
    if (uid) return `${uid}_isRishu`;
  }
  return '';
}

function withRishuBootstrap(prev: KyukoPortalState, items: KyukoRow[]): Partial<KyukoPortalState> {
  if (prev.rishuReady) return {};
  const tok = firstRishuToken(items);
  if (!tok) return {};
  return { rishuToken: tok, rishuReady: true };
}

/** 休講・補講・教室変更の画面へ 1 通を反映する。最初に利用者 ID が分かった時点で、履修中の講義だけに絞るための値を決める */
export function reduceKyukoPortalMessage(
  prev: KyukoPortalState,
  msg: PortalCapturedMessage,
): KyukoPortalState {
  if (msg.type === MSG.kinoMessage && msg.data !== undefined && isKinoMessagePayload(msg.data)) {
    return { ...prev, kinoData: msg.data };
  }
  if (msg.type === MSG.kyukoInfo && Array.isArray(msg.items)) {
    const items = msg.items.filter(isRecord);
    return { ...prev, kkRaw: items, ...withRishuBootstrap(prev, items) };
  }
  if (msg.type === MSG.hokoInfo && Array.isArray(msg.items)) {
    const items = msg.items.filter(isRecord);
    return { ...prev, hkRaw: items, ...withRishuBootstrap(prev, items) };
  }
  if (msg.type === MSG.kyoshitsuChange && Array.isArray(msg.items)) {
    const items = msg.items.filter(isRecord);
    return { ...prev, kcRaw: items, ...withRishuBootstrap(prev, items) };
  }
  return prev;
}

/** 休講・補講・教室変更の画面の初期の内容 */
export const initialKyukoPortalState = (): KyukoPortalState => ({
  kinoData: null,
  kkRaw: null,
  hkRaw: null,
  kcRaw: null,
  rishuToken: '',
  rishuReady: false,
});
