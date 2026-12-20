import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { SK } from '../../contract/storage-keys';
import { addDaysIso, toIsoLocal } from '../../domain/calendar/dates';
import { PortalDemoApi } from '../../domain/extension/portal-demo/api';
import { kyukoNote, isKyoshitsuChangeAllFollowing } from '../../domain/portal/messages-pages';
import { parseNewsListResponse, newsImportance } from '../../domain/portal/news';
import { decodePortalSyncWire, encodePortalSyncWire } from './wire';

vi.mock('../../contract/portal-sync-secret', () => ({
  readPortalSyncEncryptionSecret: () => 'test-secret-0123456789abcdef',
}));

// 一括テストでは同じデモ応答を Flutter のモデルにも渡し、設定を往復させる。
const dir = process.env.KCG_PORTAL_FIXTURES;
it('拡張とアプリで共通のポータル応答と同期データを使う', async () => {
  if (dir && process.env.KCG_VERIFY_MOBILE === '1') {
    const decoded = await decodePortalSyncWire(readFileSync(join(dir, 'app.wire'), 'utf8'));
    expect(decoded).toMatchObject({
      kind: 'ok',
      generation: {
        rev: 'app98765',
        space: 'test-space',
        doc: {
          [SK.theme]: { v: 'honey' },
          [SK.calendarWeekStart]: { v: 'monday' },
        },
      },
    });
    return;
  }
  const api = new PortalDemoApi();
  const rows = (path: string) => {
    const data = api.respond('GET', 'https://home.kcg.ac.jp/portal/api/' + path)?.json;
    expect(Array.isArray(data) && data.length > 0).toBe(true);
    return data as Record<string, unknown>[];
  };
  const news = rows('NewsTopCountHome/');
  const cancelled = rows('KyukoInfo');
  const rooms = rows('KyoshitsuChangeInfo');
  const today = toIsoLocal(new Date());
  const exams = rows(
    'TeikishikenCalendar/?uKbn=1&start=' + addDaysIso(today, -7) + '&end=' + addDaysIso(today, 35),
  );
  const expected = {
    important: parseNewsListResponse(news)
      ?.filter((n) => newsImportance(n) !== 'normal' && String(n.readFlg) === '0')
      .map((n) => String(n.id)),
    notes: cancelled.map(kyukoNote),
    following: rooms.map(isKyoshitsuChangeAllFollowing),
    exams: exams.map((e) => [e.title, String(e.start).slice(0, 10)]),
  };
  expect(expected.important).toHaveLength(4);
  expect(expected.notes.filter(Boolean)).toHaveLength(2);
  expect(expected.following).toContain(true);
  const s = { t: 1760000000000, d: 'ext001' };
  const wire = await encodePortalSyncWire(
    {
      [SK.theme]: { s, v: 'powder' },
      [SK.calendarWeekStart]: { s, v: 'monday' },
    },
    { rev: 'ext12345', space: 'test-space' },
  );
  if (dir) {
    writeFileSync(
      join(dir, 'portal.json'),
      JSON.stringify({ news, cancelled, rooms, exams, expected }),
    );
    writeFileSync(join(dir, 'ext.wire'), wire);
  }
});
