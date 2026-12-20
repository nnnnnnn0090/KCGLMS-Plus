/**
 * 設定パネルから開く「更新履歴」モーダル（オーバーレイルートへの portal）。
 */

import { useI18n } from '../i18n';
import { SettingsModalShell, type SettingsModalState } from './SettingsModalShell';
import type { ParsedChangelogRelease } from '../../domain/extension/changelog';

/** `SettingsChangelogModal` に渡すもの。開閉の状態は `useChangelogModal` が持つ。 */
export interface SettingsChangelogModalProps extends SettingsModalState {
  loading: boolean;
  err: string | null;
  list: ParsedChangelogRelease[] | null;
}

/** 更新履歴の画面。読み込み中と失敗したときは、その旨を出す。 */
export function SettingsChangelogModal({
  loading,
  err,
  list,
  ...state
}: SettingsChangelogModalProps) {
  const { t } = useI18n();
  return (
    <SettingsModalShell name="changelog" title={t.settings.changelogTitle} state={state}>
      {loading ? <p className="p-changelog-modal-status">{t.common.loading}</p> : null}
      {err ? (
        <p className="p-changelog-modal-status p-changelog-modal-status--error" role="alert">
          {err}
        </p>
      ) : null}
      {!loading && list && list.length > 0 ? (
        <div className="p-settings-changelog-list">
          {list.map((rel) => (
            <article key={rel.version} className="p-settings-changelog-rel">
              <h3 className="p-settings-changelog-rel-heading">
                {rel.version}
                {rel.date ? ` · ${rel.date}` : ''}
              </h3>
              {rel.title ? <p className="p-settings-changelog-rel-title">{rel.title}</p> : null}
              {rel.highlights.length > 0 ? (
                <ul className="p-settings-changelog-ul">
                  {rel.highlights.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              ) : null}
              {rel.notes.map((t, i) => (
                <p key={`n-${rel.version}-${i}`} className="p-settings-changelog-note">
                  {t}
                </p>
              ))}
            </article>
          ))}
        </div>
      ) : null}
    </SettingsModalShell>
  );
}
