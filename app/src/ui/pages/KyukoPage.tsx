/** 休講・補講・教室変更の一覧ページ。自分が履修している授業だけに絞ることができる。 */

import { useReducer, useCallback, useEffect, useRef, useState } from 'react';
import { urls } from '../../services/portal/api';
import { pageFetch } from '../../services/portal/page-fetch';
import { currentNendo } from '../../domain/calendar/dates';
import type { PortalCapturedMessage } from '../../domain/portal/types';
import { usePortalMessage } from '../hooks/usePortalMessage';
import {
  initialKyukoPortalState,
  reduceKyukoPortalMessage,
  pickUnderscore,
  kyukoNote,
  isKyoshitsuChangeAllFollowing,
} from '../../domain/portal/messages-pages';
import { portalDateDisplay } from '../../domain/portal/date-display';
import {
  PORTAL_HOKO_RISHU_KEYS,
  PORTAL_KYOSHITSU_CHANGE_RISHU_KEYS,
  PORTAL_KYUKO_RISHU_KEYS,
} from '../../domain/portal/kyoshitsu-change';
import { PageShell } from '../layout/PageShell';
import { KinoPanel } from '../home/KinoPanel';
import { useI18n } from '../i18n';

// ─── 型 ───────────────────────────────────────────────────────────────────

type Row = Record<string, unknown>;

// ─── ヘルパー ─────────────────────────────────────────────────────────────

/**
 * 自分の授業だけに絞る。履修の欄か担当の先生の欄に自分の印（userId + "_isRishu"）が
 * 入っている行を残す。見る欄は元のポータルの `arrayFilter` と同じ。
 */
function filterByRishuToken(
  list: Row[] | null,
  token: string,
  keys: { rishu: readonly string[]; kyoin: readonly string[] },
): Row[] {
  if (!Array.isArray(list)) return [];
  if (!token) return list.slice();
  return list.filter((item) => {
    const check = (v: unknown) => v != null && String(v).includes(token);
    return keys.rishu.some((k) => check(item[k])) || keys.kyoin.some((k) => check(item[k]));
  });
}

// ─── 行コンポーネント ─────────────────────────────────────────────────────

function KyukoRow({ row }: { row: Row }) {
  return (
    <tr>
      <td>{portalDateDisplay(pickUnderscore(row, 'kyukoDate'))}</td>
      <td>{pickUnderscore(row, 'yobi')}</td>
      <td>{pickUnderscore(row, 'jigen')}</td>
      <td>{pickUnderscore(row, 'kogiNm')}</td>
      <td className="p-kyuko-hide-narrow">{pickUnderscore(row, 'kyoinNms')}</td>
      <td className="p-kyuko-hide-narrow">{kyukoNote(row)}</td>
      <td>{pickUnderscore(row, 'kyoinCds')}</td>
      <td>{pickUnderscore(row, 'gakuseiRishuFlgKyuko')}</td>
    </tr>
  );
}

function HokoRow({ row }: { row: Row }) {
  return (
    <tr>
      <td>{portalDateDisplay(pickUnderscore(row, 'hokoDate'))}</td>
      <td>{pickUnderscore(row, 'hokoYobi')}</td>
      <td>{pickUnderscore(row, 'hokoJigen')}</td>
      <td>{pickUnderscore(row, 'hokoKogiNm')}</td>
      <td className="p-kyuko-hide-narrow">{pickUnderscore(row, 'hokoKyoinNms')}</td>
      <td className="p-kyuko-hide-narrow">{pickUnderscore(row, 'hokoKyoshitsuNms')}</td>
      <td className="p-kyuko-hide-narrow">{pickUnderscore(row, 'hokoBiko')}</td>
      <td>{pickUnderscore(row, 'hokoKyoinCds')}</td>
      <td>{pickUnderscore(row, 'gakuseiRishuFlgHoko')}</td>
    </tr>
  );
}

function KcRow({ row }: { row: Row }) {
  const { t } = useI18n();
  return (
    <tr>
      <td>
        {portalDateDisplay(pickUnderscore(row, 'kcDate'))}
        {isKyoshitsuChangeAllFollowing(row) ? (
          <span className="p-kyuko-all-following">{t.kyukoPage.allFollowing}</span>
        ) : null}
      </td>
      <td>{pickUnderscore(row, 'kcYobi')}</td>
      <td>{pickUnderscore(row, 'kcJigen')}</td>
      <td>{pickUnderscore(row, 'kcKogiNm')}</td>
      <td className="p-kyuko-hide-narrow">{pickUnderscore(row, 'kcKyoinNms')}</td>
      <td className="p-kyuko-hide-narrow">{pickUnderscore(row, 'kyoshitsuNmsOld')}</td>
      <td className="p-kyuko-hide-narrow">{pickUnderscore(row, 'kyoshitsuNmsNew')}</td>
      <td className="p-kyuko-hide-narrow">{pickUnderscore(row, 'kcBiko')}</td>
      <td>{pickUnderscore(row, 'kcKyoinCds')}</td>
      <td>{pickUnderscore(row, 'gakuseiRishuFlgKc')}</td>
    </tr>
  );
}

/** ローディング/空/データ の 3 状態を切り替えるテーブル tbody ヘルパー */
function TableBody({
  rows,
  emptyMsg,
  colSpan,
  RowComp,
}: {
  rows: Row[] | null;
  emptyMsg: string;
  colSpan: number;
  RowComp: React.ComponentType<{ row: Row }>;
}) {
  const { t } = useI18n();
  if (rows === null)
    return (
      <tr>
        <td colSpan={colSpan}>
          <p className="p-news-empty">{t.common.loading}</p>
        </td>
      </tr>
    );
  if (rows.length === 0)
    return (
      <tr>
        <td colSpan={colSpan}>
          <p className="p-news-empty">{emptyMsg}</p>
        </td>
      </tr>
    );
  return (
    <>
      {rows.map((row, i) => (
        <RowComp key={i} row={row} />
      ))}
    </>
  );
}

// ─── コンポーネント ────────────────────────────────────────────────────────

/** 表の見出しの 1 列。狭い画面で隠す列には narrowHidden を付ける */
interface KyukoColumn {
  label: string;
  narrowHidden?: boolean;
}

/** 休講・補講・教室変更の表 1 つ（見出しの列の数だけ、空のときの行を広げる） */
function KyukoTableSection({
  id,
  title,
  columns,
  rows,
  emptyMsg,
  RowComp,
}: {
  id: string;
  title: string;
  columns: readonly KyukoColumn[];
  rows: Row[] | null;
  emptyMsg: string;
  RowComp: React.ComponentType<{ row: Row }>;
}) {
  return (
    <section className="p-panel p-news-table-wrap" id={id}>
      <span className="p-panel-head">{title}</span>
      <div className="p-news-table-scroll">
        <table className="p-news-table p-kyuko-table" aria-label={title}>
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c.label}
                  scope="col"
                  className={c.narrowHidden ? 'p-kyuko-hide-narrow' : undefined}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <TableBody rows={rows} emptyMsg={emptyMsg} colSpan={columns.length} RowComp={RowComp} />
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** 休講・補講・教室変更の一覧 */
export function KyukoPage() {
  const { t } = useI18n();
  const nendo = String(currentNendo());

  const [state, dispatch] = useReducer(
    reduceKyukoPortalMessage,
    undefined,
    initialKyukoPortalState,
  );
  const { kinoData, kkRaw, hkRaw, kcRaw, rishuToken, rishuReady } = state;

  const [onlyRishu, setOnlyRishu] = useState(false);
  const didBootstrapRishu = useRef(false);
  useEffect(() => {
    if (didBootstrapRishu.current || !rishuReady || !rishuToken) return;
    didBootstrapRishu.current = true;
    setOnlyRishu(true);
  }, [rishuReady, rishuToken]);

  // 3 つのエンドポイントを並列フェッチ
  useEffect(() => {
    pageFetch(urls.kyukoInfo(nendo));
    pageFetch(urls.hokoInfo(nendo));
    pageFetch(urls.kyoshitsuChange(nendo));
  }, [nendo]);

  const handleMessage = useCallback((msg: PortalCapturedMessage) => {
    dispatch(msg);
  }, []);

  usePortalMessage(handleMessage);

  const token = onlyRishu && rishuToken ? rishuToken : '';

  const kkFiltered = token
    ? filterByRishuToken(kkRaw, token, PORTAL_KYUKO_RISHU_KEYS)
    : (kkRaw ?? []);
  const hkFiltered = token
    ? filterByRishuToken(hkRaw, token, PORTAL_HOKO_RISHU_KEYS)
    : (hkRaw ?? []);
  const kcFiltered = token
    ? filterByRishuToken(kcRaw, token, PORTAL_KYOSHITSU_CHANGE_RISHU_KEYS)
    : (kcRaw ?? []);

  return (
    <PageShell variant="news" title={t.kyukoPage.title(nendo)}>
      <KinoPanel data={kinoData} />

      <div className="p-news-page p-kyuko-page">
        <div className="p-news-primary">
          {/* ページ内ジャンプナビ */}
          <nav className="p-kyuko-jump" aria-label={t.kyukoPage.jumpAria}>
            <a className="p-nav-btn" href="#p-kyuko-section">
              {t.kyukoPage.kyukoList}
            </a>
            <a className="p-nav-btn" href="#p-hoko-section">
              {t.kyukoPage.hokoList}
            </a>
            <a className="p-nav-btn" href="#p-kc-section">
              {t.kyukoPage.classroomChangeList}
            </a>
          </nav>

          <KyukoTableSection
            id="p-kyuko-section"
            title={t.kyukoPage.kyukoList}
            columns={[
              { label: t.kyukoPage.date },
              { label: t.kyukoPage.weekday },
              { label: t.kyukoPage.period },
              { label: t.kyukoPage.lecture },
              { label: t.kyukoPage.teacher, narrowHidden: true },
              { label: t.kyukoPage.note, narrowHidden: true },
              { label: t.kyukoPage.teacherCode },
              { label: t.kyukoPage.rishuFlag },
            ]}
            rows={kkRaw === null ? null : kkFiltered}
            emptyMsg={t.kyukoPage.emptyKyuko}
            RowComp={KyukoRow}
          />
          <KyukoTableSection
            id="p-hoko-section"
            title={t.kyukoPage.hokoList}
            columns={[
              { label: t.kyukoPage.date },
              { label: t.kyukoPage.weekday },
              { label: t.kyukoPage.period },
              { label: t.kyukoPage.lecture },
              { label: t.kyukoPage.teacher, narrowHidden: true },
              { label: t.kyukoPage.classroom, narrowHidden: true },
              { label: t.kyukoPage.note, narrowHidden: true },
              { label: t.kyukoPage.teacherCode },
              { label: t.kyukoPage.rishuFlag },
            ]}
            rows={hkRaw === null ? null : hkFiltered}
            emptyMsg={t.kyukoPage.emptyHoko}
            RowComp={HokoRow}
          />
          <KyukoTableSection
            id="p-kc-section"
            title={t.kyukoPage.classroomChangeList}
            columns={[
              { label: t.kyukoPage.date },
              { label: t.kyukoPage.weekday },
              { label: t.kyukoPage.period },
              { label: t.kyukoPage.lecture },
              { label: t.kyukoPage.teacher, narrowHidden: true },
              { label: t.kyukoPage.before, narrowHidden: true },
              { label: t.kyukoPage.after, narrowHidden: true },
              { label: t.kyukoPage.note, narrowHidden: true },
              { label: t.kyukoPage.teacherCode },
              { label: t.kyukoPage.rishuFlag },
            ]}
            rows={kcRaw === null ? null : kcFiltered}
            emptyMsg={t.kyukoPage.emptyClassroomChange}
            RowComp={KcRow}
          />
        </div>

        {/* 絞り込みサイドバー */}
        <aside className="p-news-aside" aria-label={t.kyukoPage.filterAria}>
          <h2 className="p-news-filter-page-title">{t.newsPage.filterTitle}</h2>
          <div className="p-news-mat">
            <label className="p-settings-row p-kyuko-rishu-row">
              <input
                type="checkbox"
                disabled={!rishuReady}
                checked={onlyRishu}
                onChange={(e) => setOnlyRishu(e.target.checked)}
              />
              <span>{t.kyukoPage.onlyMyCourses}</span>
            </label>
            {!rishuReady && <p className="p-news-mat-hint">{t.kyukoPage.waitForApi}</p>}
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
