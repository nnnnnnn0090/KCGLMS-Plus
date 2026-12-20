/**
 * お知らせへの返信の一覧と送信の欄。相手からの未読の返信は、画面に入ったら既読にする。
 */

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  deleteNewsReply,
  markNewsReplyRead,
  markNewsReplyUnread,
  sendNewsReply,
} from '../../services/portal/news';
import {
  firstUnreadReplyId,
  type NewsAttachment,
  type NewsDetail,
  type NewsReplyMessage,
} from '../../domain/portal/news';
import type { I18nMessages } from '../../domain/i18n/messages';
import { useI18n } from '../i18n';
import { AttachmentButtons } from './NewsAttachments';

interface ReplyActions {
  onDownload: (file: NewsAttachment) => Promise<boolean>;
  onMarkUnread: (m: NewsReplyMessage) => void;
  onDelete: (m: NewsReplyMessage) => void;
  busyReplyId: string | null;
}

function ReplyMessage({
  m,
  actions,
  t,
}: {
  m: NewsReplyMessage;
  actions: ReplyActions;
  t: I18nMessages;
}) {
  if (m.deleted) {
    return (
      <div className={`p-news-reply-deleted${m.self ? ' is-self' : ''}`}>
        {t.detailPage.replyDeleted}
      </div>
    );
  }
  const busy = actions.busyReplyId !== null;
  return (
    <div
      className={`p-news-reply-msg${m.self ? ' is-self' : ' is-other'}${m.unread ? ' is-unread' : ''}`}
      data-reply-id={!m.self && m.unread ? m.replyId : undefined}
    >
      {!m.self || m.narikawari ? (
        <div className="p-news-reply-sender">
          {m.sender}
          {m.narikawari ? (
            <span className="p-news-reply-proxy">{t.detailPage.replyProxy}</span>
          ) : null}
          {m.requestReply ? (
            <span className="p-news-reply-again">{t.detailPage.replyAgain}</span>
          ) : null}
        </div>
      ) : null}
      <div className="p-news-reply-text">{m.text}</div>
      {m.attachmentFiles.length > 0 ? (
        <AttachmentButtons files={m.attachmentFiles} onDownload={actions.onDownload} />
      ) : null}
      <div className="p-news-reply-meta">
        <span className="p-news-reply-time">{m.time}</span>
        {m.self && m.canDelete ? (
          <button
            type="button"
            className="p-news-link-btn"
            disabled={busy}
            onClick={() => actions.onDelete(m)}
          >
            {t.common.delete}
          </button>
        ) : null}
        {!m.self ? (
          <button
            type="button"
            className="p-news-link-btn"
            disabled={busy}
            onClick={() => actions.onMarkUnread(m)}
          >
            {t.detailPage.replyMarkUnread}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** 相手からの未読の返信が画面に入ったら既読にする（ポータルと同じく 7 割見えたら） */
function useMarkRepliesReadWhenSeen(
  container: HTMLElement | null,
  replies: readonly NewsReplyMessage[],
) {
  const sent = useRef(new Set<string>());
  const manual = useRef(new Set<string>());
  const pending = useRef(new Map<string, Promise<unknown>>());
  useEffect(() => {
    if (!container || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.7) continue;
          const id = (entry.target as HTMLElement).dataset.replyId;
          observer.unobserve(entry.target);
          if (!id || sent.current.has(id) || manual.current.has(id)) continue;
          sent.current.add(id);
          const request = markNewsReplyRead(id)
            .then((res) => {
              if (!res.ok) sent.current.delete(id);
            })
            .finally(() => pending.current.delete(id));
          pending.current.set(id, request);
        }
      },
      { threshold: 0.7 },
    );
    for (const el of container.querySelectorAll<HTMLElement>('[data-reply-id]')) {
      observer.observe(el);
    }
    return () => observer.disconnect();
  }, [container, replies]);

  // 同じ詳細の表示中は手動の未読を優先する。進行中の既読があれば完了を待つ。
  return async (newsId: string, id: string) => {
    manual.current.add(id);
    await pending.current.get(id);
    const res = await markNewsReplyUnread(newsId, id);
    if (!res.ok) manual.current.delete(id);
    return res;
  };
}

export function ReplySection({
  detail,
  onChanged,
  onDownload,
  setNotice,
}: {
  detail: NewsDetail;
  onChanged: () => void;
  onDownload: (file: NewsAttachment) => Promise<boolean>;
  setNotice: (msg: string) => void;
}) {
  const { t } = useI18n();
  const [threadEl, setThreadEl] = useState<HTMLDivElement | null>(null);
  const [text, setText] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [busyReplyId, setBusyReplyId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const markUnread = useMarkRepliesReadWhenSeen(threadEl, detail.replies);

  const actions: ReplyActions = {
    onDownload,
    busyReplyId,
    onMarkUnread: (m) => {
      setBusyReplyId(m.replyId);
      void markUnread(detail.id, m.replyId).then((res) => {
        setBusyReplyId(null);
        if (res.ok) onChanged();
        else setNotice(res.message || t.detailPage.replyActionFailed);
      });
    },
    onDelete: (m) => {
      if (!window.confirm(t.detailPage.replyDeleteConfirm)) return;
      setBusyReplyId(m.replyId);
      void deleteNewsReply(detail.id, m.replyId).then((res) => {
        setBusyReplyId(null);
        if (res.ok) onChanged();
        else setNotice(res.message || t.detailPage.replyActionFailed);
      });
    },
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    if (!detail.canReply) {
      setFormError(detail.replyUnavailableReason || t.detailPage.replyUnavailable);
      return;
    }
    if (!text.trim()) {
      setFormError(t.detailPage.replyRequired);
      return;
    }
    setFormError('');
    const target = detail.replyToNm ? `${t.detailPage.replyTo(detail.replyToNm)}\n\n` : '';
    const fileNote = files.length ? `\n\n${t.detailPage.replyFiles(files.length)}` : '';
    if (!window.confirm(`${t.detailPage.replySendConfirm}\n\n${target}${text}${fileNote}`)) return;
    setSending(true);
    const res = await sendNewsReply({
      newsId: detail.id,
      text,
      replySendKubun: detail.replySendKubun,
      files,
    });
    setSending(false);
    if (!res.ok) {
      setFormError(res.message || t.detailPage.replySendFailed);
      return;
    }
    setText('');
    setFiles([]);
    setNotice(res.message || t.detailPage.replySent);
    onChanged();
  }

  const unreadLineId = firstUnreadReplyId(detail.replies);

  return (
    <section className="p-panel" id="p-news-detail-replies">
      <span className="p-panel-head">{t.detailPage.replies}</span>
      <div className="p-panel-body">
        <div className="p-news-reply-thread" ref={setThreadEl}>
          {detail.replies.length === 0 ? (
            <p className="p-empty">{t.detailPage.repliesEmpty}</p>
          ) : (
            detail.replies.map((m, i) => (
              <div key={`${m.replyId}\t${i}`}>
                {unreadLineId && m.replyId === unreadLineId ? (
                  <div className="p-news-reply-unread-line">
                    <span>{t.detailPage.replyLastRead}</span>
                  </div>
                ) : null}
                <ReplyMessage m={m} actions={actions} t={t} />
              </div>
            ))
          )}
        </div>

        {detail.canReply ? (
          <form className="p-news-reply-form" onSubmit={(e) => void submit(e)}>
            {detail.replyToNm ? (
              <p className="p-news-reply-to">{t.detailPage.replyTo(detail.replyToNm)}</p>
            ) : null}
            <textarea
              disabled={sending}
              className="p-news-kw p-news-reply-input"
              rows={3}
              placeholder={t.detailPage.replyPlaceholder}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <input
              ref={fileInputRef}
              type="file"
              disabled={sending}
              multiple
              hidden
              onChange={(e) => {
                const picked = [...(e.target.files ?? [])];
                setFiles((prev) => [...prev, ...picked]);
                e.target.value = '';
              }}
            />
            {files.length > 0 ? (
              <ul className="p-news-reply-files">
                {files.map((f, i) => (
                  <li key={`${f.name}\t${i}`}>
                    <span>{f.name}</span>
                    <button
                      type="button"
                      className="p-news-link-btn"
                      aria-label={t.detailPage.replyRemoveFile(f.name)}
                      disabled={sending}
                      onClick={() => setFiles((prev) => prev.filter((_, k) => k !== i))}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {formError ? (
              <p className="p-news-reply-error" role="alert">
                {formError}
              </p>
            ) : null}
            <div className="p-news-reply-actions">
              <button
                type="button"
                className="p-news-clear-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={sending}
              >
                {t.detailPage.replyAttach}
              </button>
              <button type="submit" className="p-news-clear-btn is-primary" disabled={sending}>
                {sending ? t.detailPage.replySending : t.detailPage.replySend}
              </button>
            </div>
          </form>
        ) : (
          <p className="p-news-reply-unavailable">
            {detail.replyUnavailableReason || t.detailPage.replyUnavailable}
          </p>
        )}
      </div>
    </section>
  );
}
