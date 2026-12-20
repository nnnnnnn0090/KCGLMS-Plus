/** デモのお知らせの状態（スター・既読・返信）と、本文 */

import type { NewsListItem } from '../../portal/types';
import { dateTime } from './dates';
import { DEMO_NEWS_CATEGORIES, SENDERS, type DemoNewsSeed } from './news-seeds';

const DEMO_ID_BASE = 900001;

export interface DemoReply {
  id: string;
  sender: string;
  text: string;
  time: string;
  self: boolean;
  deleted: boolean;
  read: boolean;
  files: string[];
  requestReply?: boolean;
}

/** スター・既読・返信など、操作で変わる分 */
export interface DemoState {
  favourites: string[];
  unfavourites: string[];
  read: string[];
  replies: Record<string, DemoReply[]>;
  nextReplyId: number;
  /** 返信の通知を止めたお知らせ */
  muted: string[];
}

/** 状態の置き場所（ページの sessionStorage など） */
export interface DemoStateStore {
  load(): string | null;
  save(value: string): void;
}

function initialReplies(): Record<string, DemoReply[]> {
  const id = (n: number) => String(DEMO_ID_BASE + n);
  return {
    [id(3)]: [
      {
        id: '7001',
        sender: '教務課 高橋',
        text: '中間発表の希望日を、次の候補から返信でお知らせください。\n・1/13（水）3限\n・1/14（木）4限',
        time: dateTime(-1, '12:05'),
        self: false,
        deleted: false,
        read: true,
        files: [],
      },
      {
        id: '7002',
        sender: 'あなた',
        text: '1/14（木）4限を希望します。',
        time: dateTime(-1, '13:40'),
        self: true,
        deleted: false,
        read: true,
        files: [],
      },
      {
        id: '7003',
        sender: '教務課 高橋',
        text: '承知しました。発表資料は前日までに提出してください。テンプレートを添付します。',
        time: dateTime(0, '10:20'),
        self: false,
        deleted: false,
        read: false,
        files: ['中間発表テンプレート.pptx'],
        requestReply: true,
      },
    ],
    [id(5)]: [
      {
        id: '7101',
        sender: '学生課 伊藤',
        text: '継続願の提出前に、記入内容を返信で確認できます。',
        time: dateTime(-2, '10:00'),
        self: false,
        deleted: false,
        read: true,
        files: [],
      },
      {
        id: '7102',
        sender: 'あなた',
        text: '（このメッセージは削除されました）',
        time: dateTime(-2, '11:15'),
        self: true,
        deleted: true,
        read: true,
        files: [],
      },
      {
        id: '7103',
        sender: 'あなた',
        text: '記入した継続願を添付します。確認をお願いします。',
        time: dateTime(-2, '11:20'),
        self: true,
        deleted: false,
        read: true,
        files: ['継続願_記入済み.pdf'],
      },
      {
        id: '7104',
        sender: '学生課 伊藤',
        text: '確認しました。2枚目の押印欄だけ漏れているので、窓口で押印をお願いします。',
        time: dateTime(-1, '09:30'),
        self: false,
        deleted: false,
        read: false,
        files: [],
      },
    ],
    [id(9)]: [],
  };
}

export function initialState(): DemoState {
  return {
    favourites: [],
    unfavourites: [],
    read: [],
    replies: initialReplies(),
    nextReplyId: 8000,
    muted: [],
  };
}

const BODY_TEXT: Record<number, string> = {
  0: '年末年始（12/26〜1/6）は窓口業務を休止します。\n証明書の発行は 12/25（金）17:00 までに申し込んでください。\n\n詳しくは添付のスケジュールを確認してください。',
  1: '本日 7:50〜8:20 の間、学内ネットワークに障害が発生していました。\n現在は復旧しています。授業で使うサービスに問題があれば情報システム室まで連絡してください。',
  3: 'プロジェクト演習の中間発表の希望日を、このお知らせへの返信で回答してください。',
  4: 'IT・ゲーム業界の企業 12 社が参加する学内説明会を開催します。\n参加希望者はキャリアセンターのフォームから申し込んでください。',
  5: '奨学金を継続して受けるには、継続願の提出が必要です。\n書き方は添付の資料を参照してください。質問はこのお知らせへの返信でも受け付けます。',
};

const RICH_BODY =
  '<h2>後期定期試験について</h2>' +
  '<p>後期定期試験の時間割を公開しました。<strong>試験教室は科目ごとに異なります</strong>ので、必ず確認してください。</p>' +
  '<ul><li>試験開始 10 分前までに入室すること</li><li>学生証を机の上に置くこと</li><li class="ql-indent-1">学生証を忘れた場合は教務課で仮学生証を発行します</li></ul>' +
  '<p class="ql-align-center"><u>不正行為は全科目の単位取り消しの対象です。</u></p>' +
  '<p>時間割は <a href="https://www.kcg.ac.jp/">学校のサイト</a> でも確認できます。</p>';

export interface DemoNews {
  item: NewsListItem & Record<string, unknown>;
  seed: DemoNewsSeed;
  index: number;
}

function replyFlags(replies: DemoReply[]) {
  return {
    hasReplied: replies.some((r) => r.self && !r.deleted) ? 1 : 0,
    hasUnreadReply: replies.some((r) => !r.self && !r.deleted && !r.read) ? 1 : 0,
  };
}

/** 1 件の一覧の行（スター・既読・返信の状態を反映） */
/** 重要度のコード → ポータルが一覧に出す名前（本物の API と同じ） */
const IMPORTANCE_LABELS: Readonly<Record<string, string>> = {
  '01': '通常 / Normal',
  '02': '重要',
  '03': '緊急',
};

export function demoNewsItem(
  seed: DemoNewsSeed,
  index: number,
  state: DemoState,
): NewsListItem & Record<string, unknown> {
  const id = String(DEMO_ID_BASE + index);
  const cat = DEMO_NEWS_CATEGORIES[seed.category]!;
  const fav =
    state.favourites.includes(id) || (seed.favourite === true && !state.unfavourites.includes(id));
  const read = seed.read === true || state.read.includes(id);
  const importance = seed.importance ?? '01';
  return {
    // 本物の一覧の 1 件と同じ項目を、同じ順と型でそろえる（ポータル自身の画面も読むため）
    id,
    title: seed.title,
    sender: SENDERS[seed.sender]!,
    recipient: null,
    category: cat.label,
    categoryCd: cat.cd,
    importance: IMPORTANCE_LABELS[importance] ?? IMPORTANCE_LABELS['01'],
    importanceCd: importance,
    newsDate: dateTime(-seed.daysAgo, seed.time),
    readFlg: read ? '1' : '0',
    newFlg: seed.daysAgo <= 2 ? '1' : '0',
    deadline: seed.deadline ?? '',
    catFontColor: cat.color,
    isFavourite: fav ? 1 : 0,
    replyFlg: seed.replyable ? 1 : 0,
    replyId: null,
    hasAttachment: seed.attachments?.length ? 1 : 0,
    deleteFlg: 0,
    userKubun: 0,
    isReplyTo: null,
    // 学生の画面では、本物も配信元の ID を返さない
    senderId: null,
    haishinType: seed.notice ? 1 : 0,
    convoMode: null,
    ...replyFlags(state.replies[id] ?? []),
    selfFlg: 0,
    isBcc: 0,
  };
}

const KEY_FILTERS: Readonly<Record<string, (n: DemoNews) => boolean>> = {
  important: (n) => n.item.importanceCd !== '01',
  deadline: (n) => String(n.item.deadline).length > 0,
  notnotice: (n) => n.item.haishinType !== 1,
  notice: (n) => n.item.haishinType === 1,
  reply: (n) => n.item.replyFlg === 1,
};

/** 一覧の種類（all・important・deadline・notnotice・notice・reply）で絞る */
export function demoNewsByKey(list: DemoNews[], key: string): DemoNews[] {
  const keep = KEY_FILTERS[key];
  return keep ? list.filter(keep) : list;
}

function replyRecord(r: DemoReply): Record<string, unknown> {
  return {
    id: r.id,
    replyId: r.id,
    sender: r.sender,
    text: r.deleted ? '' : r.text,
    time: r.time,
    selfFlg: r.self ? 1 : 0,
    deleteFlg: r.deleted ? 1 : 0,
    readFlg: r.read ? '1' : '0',
    canDelete: r.self && !r.deleted ? 1 : 0,
    requestReply: r.requestReply ? 1 : 0,
    isNarikawari: 0,
    attachmentFiles: r.files.map((filename, i) => ({ fileId: `${r.id}-${i + 1}`, filename })),
  };
}

/**
 * 詳細の API の答え。本物の詳細にある項目だけを、本物と同じ順と型で返す
 * （一覧の行にある既読・重要度・カテゴリのコードなどは、本物の詳細には無い）。
 */
export function demoNewsDetail(
  n: DemoNews,
  replies: DemoReply[],
  muted = false,
): Record<string, unknown> {
  const id = String(n.item.id);
  const replyable = n.seed.replyable === true;
  const sender = String(n.item.sender);
  return {
    id,
    title: n.item.title,
    category: n.item.category,
    naiyo:
      BODY_TEXT[n.index] ??
      `${n.seed.title}についてお知らせします。\n内容を確認し、必要な手続きを行ってください。\n\n問い合わせ先：${sender}`,
    naiyoHtml: n.seed.rich ? RICH_BODY : null,
    sender,
    newsDate: n.item.newsDate,
    haishinBusho: sender,
    haishinBushoCd: null,
    publicNewsFlg: 0,
    displayPeriod: dateTime(30 - n.seed.daysAgo, '17:00'),
    deadline: n.item.deadline,
    isFavourite: n.item.isFavourite,
    haishinType: n.item.haishinType,
    replyFlg: n.item.replyFlg,
    replyLimit: 0,
    replySendKubun: 0,
    canViewReplySection: replyable || replies.length > 0,
    canReply: replyable,
    replyUnavailableReason: null,
    replyOpenFlg: replyable ? 1 : 0,
    replyAutoLockEnabled: true,
    displayPeriodExpired: n.seed.expired === true,
    replyNotificationMuteFlg: muted ? 1 : 0,
    newsDeleteFlg: 0,
    replyToNm: replyable ? `${sender} 担当者` : null,
    senderId: null,
    convoMode: null,
    attachmentFiles: (n.seed.attachments ?? []).map((filename, i) => ({
      fileId: `${id}-${i + 1}`,
      filename,
    })),
    messageList: replies.map(replyRecord),
    replyTargetUserList: null,
  };
}
