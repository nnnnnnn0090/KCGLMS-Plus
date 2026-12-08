/**
 * `portal-hooks.content` が送る `postMessage` を受け取るフック。
 */

import { useEffect, useRef } from 'react';
import type { PortalCapturedMessage } from '../../domain/portal/types';
import { subscribePortalInbox } from '../../services/portal/inbox';

type Handler = (msg: PortalCapturedMessage) => void;

interface UsePortalMessageOptions {
  /** 指定時はこれらの type のみ handler を呼ぶ（例: 単一カレンダーパネル） */
  msgTypes?: readonly string[];
}

/** ポータルのフックから届くメッセージを受け取る。handler が変わっても購読し直さない */
export function usePortalMessage(handler: Handler, options?: UsePortalMessageOptions): void {
  const types = options?.msgTypes;
  const typesKey = types?.join('\0') ?? '';
  const typesListRef = useRef(types);
  typesListRef.current = types;
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    return subscribePortalInbox((msg) => handlerRef.current(msg), {
      msgTypes: typesListRef.current,
    });
  }, [typesKey]);
}
