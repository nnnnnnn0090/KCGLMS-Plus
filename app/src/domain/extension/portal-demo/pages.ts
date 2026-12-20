/** デモの休講・補講・教室変更・アンケートの行（ポータルの表のページの API が返すもの） */

import { DEMO_COURSES } from './calendars';
import { parseIsoLocal } from '../../calendar/dates';
import { day, todayIso } from './dates';
import { DEMO_USER } from './page-fields';

const RISHU = `${DEMO_USER}_isRishu`;
const YOBI = ['日', '月', '火', '水', '木', '金', '土'];

/** 架空の教員コード（本物は `12A345` の形） */
const KYOIN_CDS: Readonly<Record<string, string>> = {
  '鈴木　一郎': '90A101',
  '山田　太郎': '90A102',
  '伊藤　由美': '90A103',
  '田中　健': '90A104',
  '佐藤　花子': '90A105',
  '渡辺　誠': '90A106',
  '中村　彩': '90A107',
};

/** 架空の講義コード（本物は `126A0101` の形） */
function kogiCd(kogi: string): string {
  const i = DEMO_COURSES.findIndex(([name]) => name === kogi);
  return `126A${String(101 + Math.max(i, 0)).padStart(4, '0')}`;
}

/** 本物と同じく、`_` 付きは末尾に区切りの「,」が付く */
function codeList(values: readonly string[]): { list: string; withComma: string } {
  return { list: values.join(','), withComma: values.map((v) => `${v},`).join('') };
}

/** 休講・補講・教室変更の行に共通の、日付と履修の項目 */
function dayFields(offset: number) {
  const iso = day(offset);
  return {
    userId: DEMO_USER,
    hiduke: iso.replace(/-/g, ''),
    iso,
    yobi: YOBI[parseIsoLocal(iso).getDay()],
  };
}

function rishuFlags(rishu: boolean): [string, string] {
  // 本物は `_` 付きが 0/1、`_` なしは履修していれば利用者 ID に `_isRishu` を付けた印、していなければ空
  return [rishu ? '1' : '0', rishu ? RISHU : ''];
}

export function kyukoRows(): Record<string, unknown>[] {
  return (
    [
      [1, 2, '情報セキュリティ', '鈴木　一郎', '学会出張のため', true],
      [3, 3, 'Webプログラミング演習', '山田　太郎', '', true],
      [-2, 1, 'キャリアデザイン', '伊藤　由美', '補講は後日連絡します', false],
      [8, 4, 'ネットワーク技術', '田中　健', '', true],
    ] as const
  ).map(([offset, jigen, kogi, kyoin, note, rishu]) => {
    const d = dayFields(offset);
    const cds = codeList([KYOIN_CDS[kyoin]!]);
    const nms = codeList([kyoin]);
    const [flag, mark] = rishuFlags(rishu);
    return {
      userId: d.userId,
      hiduke: d.hiduke,
      kyukoDate: d.iso,
      yobi: d.yobi,
      jigen: String(jigen),
      kogiCd: kogiCd(kogi),
      kogiNm: kogi,
      _kyoinCds: cds.withComma,
      kyoinCds: cds.list,
      _kyoinNms: nms.withComma,
      kyoinNms: nms.list,
      gakuseiRenrakuJikou: note,
      shokuinRenrakuJikou: null,
      _gakuseiRishuFlgKyuko: flag,
      gakuseiRishuFlgKyuko: mark,
    };
  });
}

export function hokoRows(): Record<string, unknown>[] {
  return (
    [
      [2, 5, '情報セキュリティ', '鈴木　一郎', '20000201', 'B201', '', true],
      [
        9,
        3,
        'Webプログラミング演習',
        '山田　太郎',
        '10000301',
        'A301',
        'PC を持参してください',
        true,
      ],
      [12, 2, 'キャリアデザイン', '伊藤　由美', '10000201', 'A201', '', false],
    ] as const
  ).map(([offset, jigen, kogi, kyoin, roomCd, room, note, rishu]) => {
    const d = dayFields(offset);
    const cds = codeList([KYOIN_CDS[kyoin]!]);
    const nms = codeList([kyoin]);
    const roomCds = codeList([roomCd]);
    const rooms = codeList([room]);
    const [flag, mark] = rishuFlags(rishu);
    return {
      userId: d.userId,
      hiduke: d.hiduke,
      hokoDate: d.iso,
      hokoYobi: d.yobi,
      hokoJigen: String(jigen),
      hokoKogiCd: kogiCd(kogi),
      hokoKogiNm: kogi,
      _hokoKyoinCds: cds.withComma,
      hokoKyoinCds: cds.list,
      _hokoKyoinNms: nms.withComma,
      hokoKyoinNms: nms.list,
      _hokoKyoshitsuCds: roomCds.withComma,
      hokoKyoshitsuCds: roomCds.list,
      _hokoKyoshitsuNms: rooms.withComma,
      hokoKyoshitsuNms: rooms.list,
      hokoBiko: note,
      _gakuseiRishuFlgHoko: flag,
      gakuseiRishuFlgHoko: mark,
    };
  });
}

/**
 * 教室変更の行。本物はこの利用者に 1 件も無く形を確かめられないので、
 * 休講・補講の行と、ポータルの画面が読む項目（`kcDate` など）に合わせた形にする。
 */
export function kyoshitsuRows(): Record<string, unknown>[] {
  return (
    [
      [1, 1, 'データベース概論', '佐藤　花子', 'A402', 'B101', '設備点検のため', true, 1],
      [4, 2, 'アルゴリズム基礎', '渡辺　誠', 'A302', 'A305', '', true, 2],
      [6, 3, 'システム設計演習', '中村　彩', 'B401', 'B402', '', false, 1],
    ] as const
  ).map(([offset, jigen, kogi, kyoin, oldRoom, newRoom, note, rishu, henko]) => {
    const d = dayFields(offset);
    const cds = codeList([KYOIN_CDS[kyoin]!]);
    const nms = codeList([kyoin]);
    const [flag, mark] = rishuFlags(rishu);
    return {
      userId: d.userId,
      hiduke: d.hiduke,
      kcDate: d.iso,
      kcYobi: d.yobi,
      kcJigen: String(jigen),
      kcKogiCd: kogiCd(kogi),
      kcKogiNm: kogi,
      _kcKyoinCds: cds.withComma,
      kcKyoinCds: cds.list,
      _kcKyoinNms: nms.withComma,
      kcKyoinNms: nms.list,
      kyoshitsuNmsOld: oldRoom,
      kyoshitsuNmsNew: newRoom,
      // 2 はその日から後の授業すべて（ポータルは「［以降全て］」と出す）
      kyoshitsuHenkoFlg: henko,
      kcBiko: note,
      _gakuseiRishuFlgKc: flag,
      gakuseiRishuFlgKc: mark,
    };
  });
}

export function questionnaireRows(): Record<string, unknown>[] {
  const nendo = String(
    Number(todayIso().slice(0, 4)) - (Number(todayIso().slice(5, 7)) < 4 ? 1 : 0),
  );
  return DEMO_COURSES.slice(0, 6).map(([kogi, , kyoin], i) => ({
    nendo,
    questionnaireCd: '900',
    kogiCd: `D${100 + i}`,
    periodCd: '2',
    periodNo: '1',
    kogi: `${kogi}【駅前校】`,
    yobiRNm: YOBI[(i % 5) + 1],
    jigenRNm: `${(i % 5) + 1}限`,
    kyoinFullNm: kyoin,
    dispEndDateTime: `${day(7 + i)} 23:59:00`,
    existsAnswer: i % 3 === 0 ? '回答済' : '未回答',
  }));
}
