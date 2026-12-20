/**
 * 開発用ビルドの「デモデータを使う」モード（`services/extension/dev-modes`）でだけ使う、架空のポータルの API。
 *
 * ページのフックがポータルの API の代わりにここへ問い合わせるので、ホーム・お知らせ・
 * 詳細・休講補講・アンケートのどの欄にも架空の内容が入る。スター・既読・返信は
 * 手元の状態として持ち、同じタブの間はページを移っても保たれる（`DemoStateStore`）。
 *
 * 見せる用と E2E 用。配布用のビルドには入らない（`PORTAL_DEV_BUILD` が false なのでビルドで消える）。
 */

import { demoCalendarResponse } from './calendars';
import { day, pad, sortableDateTime, todayIso } from './dates';
import { SEEDS } from './news-seeds';
import {
  demoNewsByKey,
  demoNewsDetail,
  demoNewsItem,
  initialState,
  type DemoNews,
  type DemoReply,
  type DemoState,
  type DemoStateStore,
} from './news-store';
import { hokoRows, kyoshitsuRows, kyukoRows, questionnaireRows } from './pages';

export type { DemoStateStore } from './news-store';

/** multipart の中身を読む口 */
export interface DemoFormFields {
  text(name: string): string;
  files(name: string): string[];
}

export interface DemoRequestBody {
  json?: Record<string, unknown>;
  form?: DemoFormFields;
}

export interface DemoApiResponse {
  status: number;
  json: unknown;
}

const ok = (json: unknown): DemoApiResponse => ({ status: 200, json });

/** 架空の添付ファイルの取得 id の頭 */
const DEMO_DOWNLOAD_ID_PREFIX = 'demo-';

/**
 * 架空の取得 id で作った、添付ファイルの取得 URL か。
 * 添付ファイルはページの移動で受け取るので API の答えとしては返せず、呼ぶ側がこれで見分ける。
 */
export function isDemoDownloadUrl(url: string): boolean {
  return new RegExp(`/${DEMO_DOWNLOAD_ID_PREFIX}[^/]*$`).test(url);
}

/** 架空の画面上部のお知らせ */
const KINO_MESSAGE = {
  title: '【デモ】ポータルからのお知らせ',
  message:
    'これは KCGLMS+ のデモ表示です。表示されているお知らせ・予定・返信はすべて架空のものです。',
};

const PAGE_ROWS: Readonly<Record<string, () => Record<string, unknown>[]>> = {
  kyukoinfo: kyukoRows,
  hokoinfo: hokoRows,
  kyoshitsuchangeinfo: kyoshitsuRows,
  questionnaireinfo: questionnaireRows,
};

/** 架空のポータル。状態は store に保つ */
export class PortalDemoApi {
  private state: DemoState;

  /** 引数のない GET（パスの小文字 → 答え） */
  private readonly getRoutes: Readonly<Record<string, () => unknown>> = {
    newstopcounthome: () => this.items(this.news().slice(0, 30)),
    newsimportanthome: () =>
      this.items(this.news().filter((n) => n.item.importanceCd !== '01' && n.item.readFlg === '0')),
    newshomereplies: () => this.items(this.news().filter((n) => n.item.hasUnreadReply === 1)),
    newstopcountreplyable: () => this.items(demoNewsByKey(this.news(), 'reply').slice(0, 10)),
    'deliverednews/getfavourites': () =>
      this.items(this.news().filter((n) => n.item.isFavourite === 1)),
  };

  /** POST（パスの小文字 → 答え） */
  private readonly postRoutes: Readonly<
    Record<string, (json: Record<string, unknown>, body?: DemoRequestBody) => DemoApiResponse>
  > = {
    // 本物の詳細の画面は、成功の答えの userMessage をそのまま alert に出す
    'deliverednews/addfavourite': (json) => this.setFavourite(String(json.newsId ?? ''), true),
    'deliverednews/deletefavourite': (json) => this.setFavourite(String(json.newsId ?? ''), false),
    // 本文は { newsId, enabled }。enabled が 1 なら返信の通知を止める
    'deliverednews/updatereplynotificationmutesetting': (json) => {
      const id = String(json.newsId ?? '');
      const rest = this.state.muted.filter((x) => x !== id);
      this.state.muted = Number(json.enabled) === 1 ? [...rest, id] : rest;
      return this.saved();
    },
    'deliverednews/updateallreadnews': () => {
      this.state.read = this.news().map((n) => String(n.item.id));
      return this.saved();
    },
    'deliverednews/search': (json) => ok(this.items(this.searchByDate(json))),
    'deliverednews/searchall': (json) => {
      const kw = String(json.keyword ?? '').trim();
      const hits = this.news().filter((n) => kw && `${n.item.title}${n.item.sender}`.includes(kw));
      return ok(this.items(hits));
    },
    'deliverednews/sendmessagenewsdetail': (_json, body) =>
      body?.form ? this.sendReply(body.form) : { status: 400, json: {} },
    'deliverednews/updatereplyreadflg': (json) =>
      this.updateReply(json, (r) => {
        r.read = true;
      }),
    'deliverednews/unreadnewsreplydetail': (json) =>
      this.updateReply(json, (r) => {
        r.read = false;
      }),
    'deliverednews/updatereplydeleteflg': (json) =>
      this.updateReply(json, (r) => {
        if (r.self) r.deleted = true;
      }),
    filedownload: (json) =>
      ok({ id: `${DEMO_DOWNLOAD_ID_PREFIX}file-${String(json.fileId ?? '')}` }),
    replyattachmentdownload: (json) =>
      ok({ id: `${DEMO_DOWNLOAD_ID_PREFIX}reply-${String(json.fileId ?? '')}` }),
  };

  constructor(private readonly store?: DemoStateStore) {
    this.state = this.loadState();
  }

  private loadState(): DemoState {
    try {
      const raw = this.store?.load();
      const parsed = raw ? (JSON.parse(raw) as Partial<DemoState>) : null;
      if (parsed && Array.isArray(parsed.favourites) && parsed.replies) {
        return { ...initialState(), ...parsed } as DemoState;
      }
    } catch {
      /* 壊れていたら最初から */
    }
    return initialState();
  }

  private saved(userMessage?: string): DemoApiResponse {
    try {
      this.store?.save(JSON.stringify(this.state));
    } catch {
      /* 保存できなくても、このページの間は動く */
    }
    return ok(userMessage ? { userMessage } : {});
  }

  private replies(newsId: string): DemoReply[] {
    return this.state.replies[newsId] ?? [];
  }

  private news(): DemoNews[] {
    return SEEDS.map((seed, index) => ({
      item: demoNewsItem(seed, index, this.state),
      seed,
      index,
    })).sort(
      (a, b) =>
        sortableDateTime(String(b.item.newsDate)) - sortableDateTime(String(a.item.newsDate)),
    );
  }

  private items(list: DemoNews[]): unknown[] {
    return list.map((n) => n.item);
  }

  private searchByDate(json: Record<string, unknown>): DemoNews[] {
    const from = sortableDateTime(String(json.DeliveredDateTimeFrom ?? ''));
    const to = sortableDateTime(String(json.DeliveredDateTimeTo ?? ''));
    const list = this.news().filter((n) => {
      const t = sortableDateTime(String(n.item.newsDate));
      return t >= from && t <= to;
    });
    return demoNewsByKey(list, String(json.key ?? 'all'));
  }

  private monthList(months: number, key: string): unknown[] {
    const since = sortableDateTime(`${day(-Math.round(months * 30.5))} 00:00`);
    const list = this.news().filter((n) => sortableDateTime(String(n.item.newsDate)) >= since);
    return this.items(demoNewsByKey(list, key));
  }

  private detail(id: string): DemoApiResponse | null {
    const n = this.news().find((x) => x.item.id === id);
    if (!n) return null;
    if (!this.state.read.includes(id)) {
      this.state.read.push(id);
      this.saved();
    }
    return ok(demoNewsDetail(n, this.replies(id), this.state.muted.includes(id)));
  }

  private setFavourite(id: string, on: boolean): DemoApiResponse {
    const without = (xs: string[]) => xs.filter((x) => x !== id);
    this.state.favourites = on
      ? [...without(this.state.favourites), id]
      : without(this.state.favourites);
    this.state.unfavourites = on
      ? without(this.state.unfavourites)
      : [...without(this.state.unfavourites), id];
    return this.saved(on ? 'スターを付けました。' : 'スターを外しました。');
  }

  private updateReply(
    json: Record<string, unknown>,
    change: (r: DemoReply) => void,
  ): DemoApiResponse {
    const replyId = String(json.replyId ?? '');
    for (const list of Object.values(this.state.replies)) {
      const hit = list.find((r) => r.id === replyId);
      if (hit) change(hit);
    }
    return this.saved();
  }

  private sendReply(form: DemoFormFields): DemoApiResponse {
    const newsId = form.text('newsId');
    const text = form.text('text').trim();
    if (!this.news().some((n) => n.item.id === newsId && n.seed.replyable)) {
      return { status: 400, json: { userMessage: 'このお知らせには返信できません。' } };
    }
    if (!text) return { status: 400, json: { userMessage: '返信内容を入力してください。' } };
    const now = new Date();
    this.state.replies[newsId] = [
      ...this.replies(newsId),
      {
        id: String(this.state.nextReplyId++),
        sender: 'あなた',
        text,
        time: `${todayIso()} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
        self: true,
        deleted: false,
        read: true,
        files: form.files('files'),
      },
    ];
    // 本物の画面は、送れたら userMessage を alert に出してから読み直す
    return this.saved('返信を送信しました。');
  }

  private respondGet(path: string, u: URL): DemoApiResponse | null {
    // 画面上部のお知らせは `PortalKinoMessage/{画面}` のように後ろに画面の区分が付く
    if (path.startsWith('portalkinomessage')) return ok(KINO_MESSAGE);
    const route = this.getRoutes[path];
    if (route) return ok(route());
    const rows = PAGE_ROWS[path];
    if (rows) return ok(rows());
    const start = (u.searchParams.get('start') ?? '').slice(0, 10);
    const end = (u.searchParams.get('end') ?? '').slice(0, 10);
    const cal = demoCalendarResponse(path, start, end);
    if (cal) return ok(cal);
    const month = path.match(/^deliverednews\/month\/(\d+)\/([a-z]+)$/);
    if (month) return ok(this.monthList(Number(month[1]), month[2]!));
    const detail = path.match(/^deliverednews\/(\d+)$/);
    return detail ? this.detail(detail[1]!) : null;
  }

  /** API の代わりに答える。デモで扱わない API なら null（本物へ流す） */
  respond(method: string, rawUrl: string, body?: DemoRequestBody): DemoApiResponse | null {
    let u: URL;
    try {
      u = new URL(rawUrl, 'https://demo.invalid');
    } catch {
      return null;
    }
    const m = u.pathname.match(/\/portal\/api\/(.+?)\/?$/i);
    if (!m) return null;
    const path = m[1]!.toLowerCase();
    if (method === 'GET') return this.respondGet(path, u);
    const post = this.postRoutes[path];
    return post ? post(body?.json ?? {}, body) : null;
  }
}
