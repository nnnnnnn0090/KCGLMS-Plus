/**
 * キノメッセージ（学生ポータルのお知らせ）のパネル。元のホームのパネルと同じ項目を出す。
 */

import { formatMessageBody } from '../../lib/dom';

interface KinoPanelProps {
  data: { title?: string; message?: string } | null;
}

/** ポータルの機能メッセージ（画面上部のお知らせ） */
export function KinoPanel({ data }: KinoPanelProps) {
  const title = data ? String(data.title ?? '').trim() : '';
  const message = data ? String(data.message ?? '').trim() : '';
  if (!title || !message) return null;

  return (
    <section className="p-panel p-panel-kino" id="p-kino-panel">
      <span className="p-panel-head" id="p-kino-title">
        {title}
      </span>
      <div className="p-panel-body">
        <div
          className="p-kino-message"
          id="p-kino-body"
          dangerouslySetInnerHTML={{ __html: formatMessageBody(message) }}
        />
      </div>
    </section>
  );
}
