/** デモのお知らせの元（件名・配信元・カテゴリ・重要度・期限・添付ファイルなど） */

// ─── お知らせ ─────────────────────────────────────────────────────────────

export interface DemoCategory {
  cd: string;
  label: string;
  color: string | null;
}

/**
 * ポータルのカテゴリ（本物と同じコードと名前。名前は「日本語 / English」の 2 か国語）。
 * 色は本物では `#000000` のような 16 進。001 以外の色は架空。
 */
export const DEMO_NEWS_CATEGORIES: readonly DemoCategory[] = [
  { cd: '001', label: '学校より / School Announcements', color: '#000000' },
  { cd: '002', label: '学生呼び出し / Private Notice', color: '#cc0000' },
  { cd: '003', label: '休講・補講 / Canceled ・ Make-Up Classes', color: '#0055cc' },
  { cd: '004', label: '教室変更 / Classroom Change Notice', color: '#007a33' },
  { cd: '005', label: '成績通知 / Grade Announcement', color: '#7a1fa2' },
];

export const SENDERS = [
  '教務課',
  '学生課',
  'キャリアセンター',
  '情報システム室',
  '図書館',
  '国際交流センター',
];

export interface DemoNewsSeed {
  daysAgo: number;
  time: string;
  title: string;
  sender: number;
  category: number;
  importance?: '01' | '02' | '03';
  read?: boolean;
  deadline?: string;
  /** 1 = 通知（プッシュ通知つき） */
  notice?: boolean;
  attachments?: string[];
  replyable?: boolean;
  favourite?: boolean;
  rich?: boolean;
  expired?: boolean;
}

export const SEEDS: readonly DemoNewsSeed[] = [
  {
    daysAgo: 0,
    time: '09:15',
    title: '【重要】年末年始の窓口業務について',
    sender: 0,
    category: 0,
    importance: '02',
    notice: true,
    deadline: '【期限：12/25】',
    attachments: ['年末年始窓口スケジュール.pdf'],
  },
  {
    daysAgo: 0,
    time: '08:30',
    title: '【緊急】本日のネットワーク障害について（復旧済み）',
    sender: 3,
    category: 0,
    importance: '03',
    notice: true,
  },
  {
    daysAgo: 1,
    time: '17:40',
    title: '後期定期試験の時間割を公開しました',
    sender: 0,
    category: 0,
    importance: '02',
    attachments: ['後期定期試験時間割.pdf', '試験教室一覧.xlsx'],
    rich: true,
  },
  {
    daysAgo: 1,
    time: '12:05',
    title: 'プロジェクト演習 中間発表の希望日アンケート',
    sender: 0,
    category: 0,
    replyable: true,
    deadline: '【期限：12/23】',
  },
  {
    daysAgo: 2,
    time: '15:20',
    title: '学内企業説明会（IT・ゲーム業界）参加者募集',
    sender: 2,
    category: 0,
    notice: true,
    deadline: '【期限：12/24】',
    favourite: true,
  },
  {
    daysAgo: 2,
    time: '10:00',
    title: '奨学金 継続手続きのご案内',
    sender: 1,
    category: 1,
    importance: '02',
    deadline: '【期限：1/8】',
    attachments: ['継続願の書き方.pdf'],
    replyable: true,
  },
  {
    daysAgo: 3,
    time: '16:45',
    title: '拾得物のお知らせ（12月第3週）',
    sender: 1,
    category: 0,
    read: true,
  },
  {
    daysAgo: 3,
    time: '11:10',
    title: '図書館 蔵書点検に伴う臨時休館',
    sender: 4,
    category: 0,
    read: true,
  },
  {
    daysAgo: 4,
    time: '13:30',
    title: '冬季休業中の学内施設の利用について',
    sender: 1,
    category: 0,
    read: true,
    favourite: true,
  },
  {
    daysAgo: 5,
    time: '09:00',
    title: '健康診断 再受診の対象者へ',
    sender: 1,
    category: 1,
    replyable: true,
  },
  {
    daysAgo: 6,
    time: '18:00',
    title: '【教室変更】データベース概論の教室が変わります',
    sender: 0,
    category: 3,
    read: true,
  },
  {
    daysAgo: 7,
    time: '14:15',
    title: '海外研修プログラム 説明会のご案内',
    sender: 5,
    category: 0,
    read: true,
    attachments: ['海外研修パンフレット.pdf'],
  },
  {
    daysAgo: 9,
    time: '10:30',
    title: 'Microsoft 365 のパスワード変更のお願い',
    sender: 3,
    category: 0,
    importance: '02',
    read: true,
    notice: true,
  },
  {
    daysAgo: 11,
    time: '15:00',
    title: '拾得物のお知らせ（12月第1週）',
    sender: 1,
    category: 0,
    read: true,
  },
  {
    daysAgo: 13,
    time: '09:45',
    title: '学生証の更新手続きについて',
    sender: 0,
    category: 0,
    read: true,
    deadline: '【期限：終了】',
    expired: true,
  },
  {
    daysAgo: 16,
    time: '12:00',
    title: '資格試験対策講座（基本情報技術者）受講者募集',
    sender: 2,
    category: 0,
    read: true,
  },
  {
    daysAgo: 20,
    time: '16:30',
    title: '後期授業アンケートへのご協力のお願い',
    sender: 0,
    category: 0,
    read: true,
  },
  {
    daysAgo: 25,
    time: '10:00',
    title: '学園祭 出展団体の募集',
    sender: 1,
    category: 0,
    read: true,
    favourite: true,
  },
  {
    daysAgo: 31,
    time: '13:00',
    title: '情報倫理講習の受講について',
    sender: 3,
    category: 0,
    read: true,
  },
  {
    daysAgo: 38,
    time: '11:30',
    title: '奨学金説明会の開催について',
    sender: 1,
    category: 0,
    read: true,
  },
  {
    daysAgo: 46,
    time: '09:30',
    title: '後期履修登録の確認期間について',
    sender: 0,
    category: 0,
    importance: '02',
    read: true,
    deadline: '【期限：終了】',
  },
  {
    daysAgo: 58,
    time: '14:00',
    title: '拾得物のお知らせ（10月）',
    sender: 1,
    category: 0,
    read: true,
  },
  {
    daysAgo: 70,
    time: '10:15',
    title: '【休講】ネットワーク技術 4限',
    sender: 0,
    category: 2,
    read: true,
  },
  {
    daysAgo: 85,
    time: '16:00',
    title: '後期授業開始にあたって',
    sender: 0,
    category: 0,
    read: true,
  },
  {
    daysAgo: 104,
    time: '09:00',
    title: '夏季休業中の窓口業務について',
    sender: 0,
    category: 0,
    read: true,
  },
  {
    daysAgo: 128,
    time: '13:20',
    title: '前期定期試験の結果について',
    sender: 0,
    category: 4,
    read: true,
  },
  {
    daysAgo: 160,
    time: '10:40',
    title: '前期 学生生活アンケート',
    sender: 1,
    category: 0,
    read: true,
  },
  {
    daysAgo: 200,
    time: '09:00',
    title: '新年度オリエンテーションのご案内',
    sender: 0,
    category: 0,
    read: true,
  },
  {
    daysAgo: 260,
    time: '15:30',
    title: '年度末の各種証明書発行について',
    sender: 0,
    category: 0,
    read: true,
  },
];
