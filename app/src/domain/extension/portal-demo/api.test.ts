import { describe, expect, it } from 'vitest';
import { parseNewsDetail, parseNewsListResponse } from '../../portal/news';
import { addDaysIso, toIsoLocal } from '../../calendar/dates';
import { PortalDemoApi } from './api';
import { demoAssignments, demoKingLmsMessages } from './king-lms';
import { DEMO_PAGE_FIELDS } from './page-fields';

const api = (store?: { v: string | null }) =>
  new PortalDemoApi(
    store
      ? {
          load: () => store.v,
          save: (v) => {
            store.v = v;
          },
        }
      : undefined,
  );
const base = 'https://home.kcg.ac.jp/portal/api/';
const list = (a: PortalDemoApi, path: string) =>
  parseNewsListResponse(a.respond('GET', base + path)?.json) ?? [];

describe('PortalDemoApi', () => {
  it('fills every home news list and calendar', () => {
    const a = api();
    expect(list(a, 'NewsTopCountHome/?lastLogin=x')).toHaveLength(29);
    expect(list(a, 'NewsImportantHome/').length).toBeGreaterThan(0);
    expect(list(a, 'NewsHomeReplies/').length).toBeGreaterThan(0);
    expect(list(a, 'NewsTopCountReplyable/').length).toBeGreaterThan(0);
    const today = toIsoLocal(new Date());
    const q = `?uKbn=1&start=${addDaysIso(today, -7)}&end=${addDaysIso(today, 35)}`;
    for (const cal of ['Kogi', 'Hoshu', 'Campus', 'Teikishiken', 'Holiday', 'Sonota']) {
      const items = a.respond('GET', `${base}${cal}Calendar/${q}`)?.json;
      expect(Array.isArray(items) && items.length > 0, cal).toBe(true);
    }
    expect(a.respond('GET', `${base}PortalKinoMessage/1`)?.json).toMatchObject({
      title: expect.any(String),
    });
    for (const p of [
      'KyukoInfo?nendo=2026',
      'HokoInfo',
      'KyoshitsuChangeInfo',
      'questionnaireInfo',
    ]) {
      expect((a.respond('GET', base + p)?.json as unknown[]).length).toBeGreaterThan(0);
    }
  });

  it('lists notices by period and kind, and searches them', () => {
    const a = api();
    const six = list(a, 'DeliveredNews/Month/6/all');
    const twelve = list(a, 'DeliveredNews/Month/12/all');
    expect(twelve.length).toBeGreaterThan(six.length);
    expect(list(a, 'DeliveredNews/Month/6/important').every((i) => i.importanceCd !== '01')).toBe(
      true,
    );
    expect(list(a, 'DeliveredNews/Month/6/reply').every((i) => i.replyFlg === 1)).toBe(true);
    const kw = a.respond('POST', `${base}DeliveredNews/SearchAll`, { json: { keyword: '奨学金' } });
    expect((kw?.json as unknown[]).length).toBeGreaterThan(0);
    const today = toIsoLocal(new Date()).replace(/-/g, '/');
    const byDate = a.respond('POST', `${base}DeliveredNews/Search`, {
      json: {
        DeliveredDateTimeFrom: `${today} 00:00`,
        DeliveredDateTimeTo: `${today} 23:59`,
        key: 'all',
      },
    });
    expect((byDate?.json as unknown[]).length).toBe(2);
  });

  it('keeps stars, read flags and replies in the store', () => {
    const store = { v: null as string | null };
    const a = api(store);
    const first = list(a, 'NewsTopCountHome/')[0]!;
    const id = String(first.id);
    expect(first.readFlg).toBe('0');
    a.respond('POST', `${base}DeliveredNews/AddFavourite`, { json: { newsId: id, version: 1 } });
    const detail = parseNewsDetail(a.respond('GET', `${base}DeliveredNews/${id}/`)?.json);
    expect(detail?.favourite).toBe(true);

    const b = api(store);
    expect(list(b, 'DeliveredNews/GetFavourites').some((i) => String(i.id) === id)).toBe(true);
    expect(list(b, 'NewsTopCountHome/').find((i) => String(i.id) === id)?.readFlg).toBe('1');

    const replyable = list(b, 'NewsTopCountReplyable/')[0]!;
    const rid = String(replyable.id);
    const sent = b.respond('POST', `${base}DeliveredNews/SendMessageNewsDetail`, {
      form: { text: (n) => ({ newsId: rid, text: 'こんにちは' })[n] ?? '', files: () => ['a.pdf'] },
    });
    expect(sent?.status).toBe(200);
    const replies =
      parseNewsDetail(b.respond('GET', `${base}DeliveredNews/${rid}/`)?.json)?.replies ?? [];
    const mine = replies[replies.length - 1]!;
    expect(mine).toMatchObject({ self: true, text: 'こんにちは', canDelete: true });
    b.respond('POST', `${base}DeliveredNews/UpdateReplyDeleteFlg`, {
      json: { newsId: rid, replyId: mine.id },
    });
    const after =
      parseNewsDetail(b.respond('GET', `${base}DeliveredNews/${rid}/`)?.json)?.replies ?? [];
    expect(after[after.length - 1]?.deleted).toBe(true);
    expect(b.respond('POST', `${base}FileDownload/`, { json: { fileId: '9' } })?.json).toEqual({
      id: 'demo-file-9',
    });
  });

  it('leaves other APIs to the real portal', () => {
    expect(api().respond('GET', `${base}UserHtmlLink/`)).toBeNull();
    expect(api().respond('GET', 'https://home.kcg.ac.jp/portal/News')).toBeNull();
  });

  it('provides King LMS assignments and messages', () => {
    expect(demoAssignments().items.length).toBeGreaterThan(0);
    expect(demoKingLmsMessages().items.length).toBeGreaterThan(0);
  });

  it('lists every sender of the demo news in the page sender filter', () => {
    const senders = new Set(list(api(), 'NewsTopCountHome/').map((n) => String(n.sender)));
    expect(senders.size).toBeGreaterThan(1);
    for (const sender of senders) expect(DEMO_PAGE_FIELDS.newsSenders).toContain(sender);
  });

  // 本物のポータル（2026-12）の答えにある項目の名前と順。値は確かめた型にそろえる
  const REAL_LIST_KEYS =
    'id,title,sender,recipient,category,categoryCd,importance,importanceCd,newsDate,readFlg,newFlg,deadline,catFontColor,isFavourite,replyFlg,replyId,hasAttachment,deleteFlg,userKubun,isReplyTo,senderId,haishinType,convoMode,hasReplied,hasUnreadReply,selfFlg,isBcc';
  const REAL_DETAIL_KEYS =
    'id,title,category,naiyo,naiyoHtml,sender,newsDate,haishinBusho,haishinBushoCd,publicNewsFlg,displayPeriod,deadline,isFavourite,haishinType,replyFlg,replyLimit,replySendKubun,canViewReplySection,canReply,replyUnavailableReason,replyOpenFlg,replyAutoLockEnabled,displayPeriodExpired,replyNotificationMuteFlg,newsDeleteFlg,replyToNm,senderId,convoMode,attachmentFiles,messageList,replyTargetUserList';
  const REAL_KYUKO_KEYS =
    'userId,hiduke,kyukoDate,yobi,jigen,kogiCd,kogiNm,_kyoinCds,kyoinCds,_kyoinNms,kyoinNms,gakuseiRenrakuJikou,shokuinRenrakuJikou,_gakuseiRishuFlgKyuko,gakuseiRishuFlgKyuko';
  const REAL_HOKO_KEYS =
    'userId,hiduke,hokoDate,hokoYobi,hokoJigen,hokoKogiCd,hokoKogiNm,_hokoKyoinCds,hokoKyoinCds,_hokoKyoinNms,hokoKyoinNms,_hokoKyoshitsuCds,hokoKyoshitsuCds,_hokoKyoshitsuNms,hokoKyoshitsuNms,hokoBiko,_gakuseiRishuFlgHoko,gakuseiRishuFlgHoko';
  const REAL_CALENDAR_KEYS =
    'title,allDay,start,end,url,className,backgroundColor,borderColor,textColor,tooltip,sourceType,propOrder';

  const rows = (a: PortalDemoApi, path: string) =>
    a.respond('GET', `${base}${path}`)?.json as Record<string, unknown>[];

  it('一覧の 1 件は、本物と同じ項目・順・型で返す', () => {
    const a = api();
    for (const path of [
      'NewsTopCountHome/',
      'DeliveredNews/Month/12/all',
      'DeliveredNews/GetFavourites',
    ]) {
      for (const item of rows(a, path)) {
        expect(Object.keys(item).join(',')).toBe(REAL_LIST_KEYS);
        // 本物は readFlg・newFlg・importanceCd が文字列、replyFlg・haishinType などが数値
        expect(item.readFlg).toMatch(/^[01]$/);
        expect(item.newFlg).toMatch(/^[01]$/);
        expect(item.importanceCd).toMatch(/^0[123]$/);
        for (const k of ['replyFlg', 'haishinType', 'isFavourite', 'hasAttachment', 'deleteFlg']) {
          expect(typeof item[k]).toBe('number');
        }
        expect(item.senderId).toBeNull();
        expect(item.newsDate).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
        // カテゴリと重要度は、ポータルの絞り込みの欄と同じ名前
        expect(item.category).toMatch(/^.+ \/ .+$/);
        expect(['通常 / Normal', '重要', '緊急']).toContain(item.importance);
      }
    }
  });

  it('詳細は、本物の詳細にある項目だけを同じ順・型で返す', () => {
    const a = api();
    for (const id of ['900001', '900004', '900006']) {
      const d = a.respond('GET', `${base}DeliveredNews/${id}`)?.json as Record<string, unknown>;
      expect(Object.keys(d).join(',')).toBe(REAL_DETAIL_KEYS);
      for (const k of ['haishinType', 'replyFlg', 'replySendKubun', 'replyLimit']) {
        expect(typeof d[k]).toBe('number');
      }
      expect(d.replyUnavailableReason).toBeNull();
      expect(d.displayPeriod).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    }
    const replyable = a.respond('GET', `${base}DeliveredNews/900004`)?.json as Record<
      string,
      unknown
    >;
    const messages = replyable.messageList as Record<string, unknown>[];
    expect(messages.length).toBeGreaterThan(0);
    for (const m of messages) {
      // ポータルの画面は replyId を文字列で比べ、isNarikawari を読む
      expect(typeof m.replyId).toBe('string');
      expect(m).toHaveProperty('isNarikawari', 0);
    }
  });

  it('休講・補講は、本物と同じ項目・順・形で返す', () => {
    const a = api();
    const kyuko = rows(a, 'KyukoInfo?nendo=2026');
    const hoko = rows(a, 'HokoInfo?nendo=2026');
    for (const r of kyuko) {
      expect(Object.keys(r).join(',')).toBe(REAL_KYUKO_KEYS);
      expect(r.kyukoDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.hiduke).toBe(String(r.kyukoDate).replace(/-/g, ''));
      expect(r.jigen).toMatch(/^\d$/);
      expect(r.kogiCd).toMatch(/^\d{3}[A-Z]\d{4}$/);
      expect(r._kyoinCds).toBe(`${String(r.kyoinCds)},`);
      expect(r.shokuinRenrakuJikou).toBeNull();
      expect(r._gakuseiRishuFlgKyuko).toMatch(/^[01]$/);
    }
    for (const r of hoko) {
      expect(Object.keys(r).join(',')).toBe(REAL_HOKO_KEYS);
      expect(r.hokoDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.hokoJigen).toMatch(/^\d$/);
    }
    // 自分の授業の印は、ページの #userId（4 桁の数字）に _isRishu を付けたもの
    expect(DEMO_PAGE_FIELDS.userId).toMatch(/^\d{4}$/);
    expect(kyuko.some((r) => r.gakuseiRishuFlgKyuko === `${DEMO_PAGE_FIELDS.userId}_isRishu`)).toBe(
      true,
    );
  });

  it('カレンダーの予定は、本物と同じ 12 の項目で返し、授業は本物のツールチップの形にする', () => {
    const a = api();
    const start = toIsoLocal(new Date());
    const end = addDaysIso(start, 40);
    for (const name of ['Kogi', 'Hoshu', 'Campus', 'Teikishiken', 'Holiday', 'Sonota']) {
      for (const e of rows(a, `${name}Calendar/?uKbn=1&start=${start}&end=${end}`)) {
        expect(Object.keys(e).join(',')).toBe(REAL_CALENDAR_KEYS);
      }
    }
    const kogi = rows(a, `KogiCalendar/?uKbn=1&start=${start}&end=${end}`)[0]!;
    expect(kogi).toMatchObject({ allDay: true, end: null, url: null, propOrder: 3 });
    expect(kogi.tooltip).toMatch(
      /^\r\n<div id="tooltip"><ul><li>\d{4}年\d{2}月\d{2}日<\/li><li>.+<\/li><li>コード：\d{8}<\/li><li>時限：\d<\/li><li>教室：[A-Z0-9]+<\/li><\/ul><\/div>$/,
    );
  });

  it('返信の通知を止める設定を受け付け、詳細に返す', () => {
    const a = api();
    const res = a.respond('POST', `${base}DeliveredNews/UpdateReplyNotificationMuteSetting`, {
      json: { newsId: '900004', enabled: 1 },
    });
    expect(res?.status).toBe(200);
    const flag = () =>
      (a.respond('GET', `${base}DeliveredNews/900004`)?.json as Record<string, unknown>)
        .replyNotificationMuteFlg;
    expect(flag()).toBe(1);
    a.respond('POST', `${base}DeliveredNews/UpdateReplyNotificationMuteSetting`, {
      json: { newsId: '900004', enabled: 0 },
    });
    expect(flag()).toBe(0);
  });

  it('スターを付けた・外したときは、本物の画面が出す userMessage を返す', () => {
    const a = api();
    const on = a.respond('POST', `${base}DeliveredNews/AddFavourite`, {
      json: { newsId: '900002', version: 1 },
    });
    expect((on?.json as { userMessage?: string }).userMessage).toBeTruthy();
  });
});
