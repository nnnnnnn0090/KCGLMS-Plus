/**
 * King LMS から取り込んだはずの、架空の課題とメッセージ。
 * 本物は King LMS のページで取り込んで拡張の storage に置くもので、デモでは画面が storage を読む口
 * （`services/storage`）がこれを返す。
 */

import type { DuePayload } from '../../calendar/types';
import type { KingLmsMessagesPayload } from '../../king-lms/messages';
import { DEMO_COURSES } from './calendars';
import { day } from './dates';

/** 課題カレンダーの架空の課題 */
export function demoAssignments(): DuePayload {
  const items = [
    [-3, '17:00', 0, 'HTML/CSS演習課題', true],
    [-1, '23:59', 1, 'ER図の作成', false],
    [0, '23:59', 6, '探索アルゴリズム演習', false],
    [0, '23:59', 7, '画面設計書の提出', false],
    [1, '12:00', 2, '確認テスト 第10回', true],
    [2, '23:59', 3, '企画書ドラフト提出', false],
    [4, '17:00', 4, 'ネットワーク構成図', false],
    [9, '23:59', 1, 'SQL総合演習', false],
    [16, '23:59', 0, 'ポートフォリオサイト制作', false],
  ] as const;
  return {
    capturedAt: Date.now(),
    items: items.map(([offset, time, course, title, submitted], i) => ({
      courseId: `demo-${course}`,
      courseName: `${DEMO_COURSES[course]![0]}【駅前校】`,
      title,
      dueDate: `${day(offset)}T${time}:00+09:00`,
      sourceId: `demo-task-${i + 1}`,
      submitted,
    })),
  };
}

/** KING LMS のメッセージの架空の一覧 */
export function demoKingLmsMessages(): KingLmsMessagesPayload {
  const at = (offset: number, time: string) =>
    new Date(`${day(offset)}T${time}:00+09:00`).toISOString();
  const rows = [
    [
      0,
      '11:20',
      3,
      '高橋 美咲',
      true,
      '中間発表のチーム分けを掲示しました。各チームでリーダーを決めて返信してください。',
    ],
    [
      0,
      '09:05',
      1,
      '佐藤 花子',
      true,
      '来週の授業は SQL の総合演習です。ノート PC を持参してください。',
    ],
    [-1, '18:40', 0, '山田 太郎', false, 'ポートフォリオ課題の評価基準を更新しました。'],
    [
      -2,
      '13:15',
      6,
      '渡辺 誠',
      false,
      '探索アルゴリズムの演習で、質問の多かった点を補足資料にまとめました。',
    ],
  ] as const;
  return {
    capturedAt: Date.now(),
    items: rows.map(([offset, time, course, sender, unread, text], i) => ({
      courseId: `demo-${course}`,
      courseName: `${DEMO_COURSES[course]![0]}【駅前校】`,
      isOrganization: false,
      conversationId: `demo-conv-${i}`,
      messageId: `demo-msg-${i}`,
      senderName: sender,
      postDate: at(offset, time),
      unread,
      text,
      fromMe: false,
    })),
  };
}
