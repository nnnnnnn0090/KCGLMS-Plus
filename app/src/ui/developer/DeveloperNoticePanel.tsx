/**
 * ホームの開発者お知らせ。見出しを押すと、高さのアニメーションで折りたたむ
 * （折りたたみは内容ごとに覚え、内容が変わるとまた開く）。
 */

import { useMemo } from 'react';
import type { AppLanguage } from '../../domain/i18n/languages';
import type { DeveloperNoticeI18n } from '../../services/developer/content';
import { useI18n } from '../i18n';
import { renderMarkdown } from '../../lib/markdown';
import { Collapsible } from '../shared/Collapsible';

/** 開発者からのお知らせ（言語の切り替えと折りたたみつき） */
export function DeveloperNoticePanel({
  notice,
  lang,
  collapsed,
  onToggle,
}: {
  notice: DeveloperNoticeI18n;
  lang: AppLanguage;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const { t } = useI18n();
  const entry = notice.byLang?.[lang];
  const title = entry?.title || t.developerNotice.fallbackTitle;
  const message = entry?.message ?? '';
  const html = useMemo(() => (message ? renderMarkdown(message) : ''), [message]);
  if (!message) {
    return (
      <section className="p-panel">
        <span className="p-panel-head p-developer-notice-head">
          <span className="p-developer-notice-head-title">{title}</span>
        </span>
      </section>
    );
  }
  return (
    <section className={`p-panel p-developer-notice${collapsed ? ' is-collapsed' : ''}`}>
      <button
        type="button"
        className="p-panel-head p-developer-notice-head p-developer-notice-toggle"
        aria-expanded={!collapsed}
        aria-controls="p-developer-notice"
        onClick={onToggle}
      >
        <span className="p-developer-notice-head-title">{title}</span>
        <span className="p-developer-notice-toggle-hint">
          {collapsed ? t.developerNotice.expand : t.developerNotice.collapse}
          <span className="p-developer-notice-chevron" aria-hidden>
            ▾
          </span>
        </span>
      </button>
      <Collapsible id="p-developer-notice" open={!collapsed}>
        <div className="p-panel-body">
          <div className="p-developer-notice-markdown" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      </Collapsible>
    </section>
  );
}
