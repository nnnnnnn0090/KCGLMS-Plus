/**
 * React のフックを、画面を描かずに動かすテスト用の道具（jsdom 環境で使う）。
 */

import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** {@link renderHook} の戻り値 */
export interface RenderedHook<T> {
  /** 最後に描いたときのフックの戻り値 */
  result: { current: T };
  /** 外す */
  unmount: () => void;
}

/** フックを 1 回描いて、戻り値を返す。以降の更新は result.current に反映される */
export function renderHook<T>(useHook: () => T): RenderedHook<T> {
  const result = { current: undefined as T };
  function Probe() {
    result.current = useHook();
    return null;
  }
  const container = document.createElement('div');
  let root: Root;
  act(() => {
    root = createRoot(container);
    root.render(createElement(Probe));
  });
  return {
    result,
    unmount: () => act(() => root.unmount()),
  };
}

/** 保留中の Promise と React の更新を流す */
export async function flushAsync(): Promise<void> {
  await act(async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
  });
}
