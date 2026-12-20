/**
 * 拡張機能全体で共有する型定義。
 * postMessage の判別可能 union と、ホームのショートカットリンク設定型を含む。
 */

import { MSG } from '../../contract/messages';
import type { MsgType } from '../../contract/messages';

type WithSource = { source?: string };

/** ポータルのフック（MAIN ワールド）から届く、通信の写しのメッセージ */
export type PortalCapturedMessage =
  | (WithSource & { type: typeof MSG.kinoMessage; data?: unknown })
  | (WithSource & { type: typeof MSG.kogiCalendar; items: unknown[]; requestUrl?: string })
  | (WithSource & { type: typeof MSG.hoshuCalendar; items: unknown[]; requestUrl?: string })
  | (WithSource & { type: typeof MSG.campusCalendar; items: unknown[]; requestUrl?: string })
  | (WithSource & { type: typeof MSG.kyukoInfo; items: unknown[]; requestUrl?: string })
  | (WithSource & { type: typeof MSG.hokoInfo; items: unknown[]; requestUrl?: string })
  | (WithSource & { type: typeof MSG.kyoshitsuChange; items: unknown[]; requestUrl?: string })
  | (WithSource & { type: typeof MSG.questionnaireInfo; items: unknown[]; requestUrl?: string })
  | (WithSource & { type: typeof MSG.deliveredNewsDetail; data?: unknown })
  | (WithSource & { type: typeof MSG.deliveredNews; items: unknown[]; requestUrl?: string })
  | (WithSource & { type: typeof MSG.newTopics; items: unknown[] })
  | (WithSource & { type: typeof MSG.kogiNews; items: unknown[] })
  | (WithSource & { type: typeof MSG.newsImportantHome; items: unknown[] })
  | (WithSource & { type: typeof MSG.newsTopCountHome; items: unknown[] })
  | (WithSource & { type: typeof MSG.newsHomeReplies; items: unknown[] })
  | (WithSource & { type: typeof MSG.newsTopCountReplyable; items: unknown[] })
  | (WithSource & { type: typeof MSG.teikishikenCalendar; items: unknown[]; requestUrl?: string })
  | (WithSource & { type: typeof MSG.holidayCalendar; items: unknown[]; requestUrl?: string })
  | (WithSource & { type: typeof MSG.sonotaCalendar; items: unknown[]; requestUrl?: string })
  | (WithSource & { type: typeof MSG.userHtmlLink; items: unknown[] })
  | (WithSource & { type: typeof MSG.userHtmlLinkMe; items: unknown[] })
  | UnknownPortalCaptured;

/** 将来の type 追加やフック拡張用フォールバック */
interface UnknownPortalCaptured {
  source?: string;
  type: MsgType | string;
  items?: unknown[];
  data?: unknown;
  requestUrl?: string;
}

// ─── お知らせ一覧行（NewsTopCountHome / DeliveredNews 等で共通）────────

/** ポータル API のお知らせ一覧行（キーは API 差分を吸収するため緩め） */
export interface NewsListItem {
  id?: unknown;
  title?: string;
  newsDate?: string;
  sender?: string;
  category?: string;
  categoryCd?: string;
  /** `01` 通常 / `02` 重要 / `03` 緊急 */
  importanceCd?: string;
  /** 重要度の表示名（ポータルが付ける） */
  importance?: string;
  readFlg?: string | number;
  newFlg?: string | number;
  /** 期限の表示（例 `【期限：12/25】`、終わったものは `【期限：終了】`）。なければ空 */
  deadline?: string | null;
  /** カテゴリの文字色（`#rrggbb` など）。ホームの「最新の 30 件」で付く */
  catFontColor?: string | null;
  /** 添付ファイルがあれば 1 */
  hasAttachment?: number | string;
  /** スター付きなら 1 以上 */
  isFavourite?: number | string;
  /** 返信できるお知らせなら 1 */
  replyFlg?: number | string;
  /** 自分が返信済みなら 1 */
  hasReplied?: number | string;
  /** 未読の返信があれば 1 */
  hasUnreadReply?: number | string;
}
