/** お知らせと返信の添付ファイルのボタン。押すとポータルの API でファイルを取る。 */

import { useState } from 'react';
import { PORTAL_DOM } from '../../contract/dom';
import type { NewsAttachment } from '../../domain/portal/news';

/** 元のページの添付ファイルのリンクをファイル名で探す（API で取れなかったときの予備） */
export function findPortalAttachmentLink(filename: string): HTMLAnchorElement | null {
  const want = String(filename).replace(/\s+/g, ' ').trim();
  if (!want) return null;
  return (
    [...document.querySelectorAll<HTMLAnchorElement>('.attachments ul.fileList a')]
      .filter((el) => !el.closest(`#${PORTAL_DOM.overlayRoot}`))
      .find((a) => a.textContent?.replace(/\s+/g, ' ').trim() === want) ?? null
  );
}

export function AttachmentButtons({
  files,
  onDownload,
}: {
  files: readonly NewsAttachment[];
  onDownload: (file: NewsAttachment) => Promise<boolean>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  if (files.length === 0) return null;
  return (
    <ul className="p-news-detail-file-list">
      {files.map((f, i) => {
        const key = `${f.fileId}\t${f.filename}\t${i}`;
        return (
          <li key={key}>
            <button
              type="button"
              className="p-news-detail-file-proxy"
              disabled={busy === key}
              onClick={() => {
                setBusy(key);
                void onDownload(f).finally(() => setBusy(null));
              }}
            >
              {f.filename}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
