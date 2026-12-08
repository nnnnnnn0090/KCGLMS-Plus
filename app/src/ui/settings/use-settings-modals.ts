/**
 * 設定パネルから開くモーダル（チェンジログ・ライセンス）の開閉状態。
 * 閉じるときはフェードアウトが終わってから DOM を外す。
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { CHANGELOG_JSON_URL } from '../../contract/origins';
import type { I18nMessages } from '../../domain/i18n/messages';
import { parseChangelogJson, type ParsedChangelogRelease } from '../../domain/extension/changelog';

/** フェードアウト（animationend）を待ってから onDone。要素が無ければすぐ、来なければ時間切れで呼ぶ */
function useFinishAfterFadeOut(
  closing: boolean,
  rootRef: RefObject<HTMLDivElement | null>,
  onDone: () => void,
): void {
  useEffect(() => {
    if (!closing) return;
    const el = rootRef.current;
    if (!el) {
      onDone();
      return;
    }
    const ms = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 30 : 220;
    const timer = window.setTimeout(onDone, ms);
    const onAnimEnd = (e: AnimationEvent) => {
      if (e.target !== el) return;
      window.clearTimeout(timer);
      el.removeEventListener('animationend', onAnimEnd);
      onDone();
    };
    el.addEventListener('animationend', onAnimEnd);
    return () => {
      window.clearTimeout(timer);
      el.removeEventListener('animationend', onAnimEnd);
    };
  }, [closing, rootRef, onDone]);
}

/** 開いたら閉じるボタンにフォーカスを移す */
function useFocusWhenOpen(
  open: boolean,
  closing: boolean,
  closeButtonRef: RefObject<HTMLButtonElement | null>,
): void {
  useLayoutEffect(() => {
    if (!open || closing) return;
    closeButtonRef.current?.focus();
  }, [open, closing, closeButtonRef]);
}

/** ライセンスの一覧の開閉。開くとすぐに閉じるボタンへフォーカスを移す。 */
export function useLicensesModal() {
  const rootRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);

  const reset = useCallback(() => {
    setOpen(false);
    setClosing(false);
  }, []);
  const openModal = useCallback(() => {
    setClosing(false);
    setOpen(true);
  }, []);
  const requestClose = useCallback(() => {
    if (!open || closing) return;
    setClosing(true);
  }, [open, closing]);

  useFinishAfterFadeOut(closing, rootRef, reset);
  useFocusWhenOpen(open, closing, closeButtonRef);
  return { rootRef, closeButtonRef, open, closing, reset, openModal, requestClose };
}

/** 更新履歴の開閉。開いたときに更新履歴を読み込む。 */
export function useChangelogModal(t: I18nMessages) {
  const rootRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  /** 古い取得の結果で上書きしないための世代番号 */
  const fetchGenRef = useRef(0);
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [list, setList] = useState<ParsedChangelogRelease[] | null>(null);

  const reset = useCallback(() => {
    fetchGenRef.current += 1;
    setOpen(false);
    setClosing(false);
    setLoading(false);
    setErr(null);
    setList(null);
  }, []);

  const fetchChangelog = useCallback(() => {
    const gen = ++fetchGenRef.current;
    setLoading(true);
    setErr(null);
    void fetch(CHANGELOG_JSON_URL, { method: 'GET', cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as unknown;
      })
      .then((raw) => {
        if (fetchGenRef.current !== gen) return;
        const parsed = parseChangelogJson(raw);
        if (!parsed) setErr(t.settings.changelogFormatError);
        setList(parsed ?? null);
      })
      .catch(() => {
        if (fetchGenRef.current !== gen) return;
        setErr(t.settings.changelogFetchError);
        setList(null);
      })
      .finally(() => {
        if (fetchGenRef.current !== gen) return;
        setLoading(false);
      });
  }, [t]);

  const openModal = useCallback(() => {
    setClosing(false);
    setOpen(true);
    setList(null);
    setErr(null);
    fetchChangelog();
  }, [fetchChangelog]);

  /** フェードアウト後に `reset` で DOM を外す */
  const requestClose = useCallback(() => {
    if (!open || closing) return;
    setClosing(true);
  }, [open, closing]);

  useFinishAfterFadeOut(closing, rootRef, reset);
  useFocusWhenOpen(open, closing, closeButtonRef);
  return {
    rootRef,
    closeButtonRef,
    open,
    closing,
    loading,
    err,
    list,
    reset,
    openModal,
    requestClose,
  };
}
