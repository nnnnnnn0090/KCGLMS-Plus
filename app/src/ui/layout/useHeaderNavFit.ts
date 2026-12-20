/**
 * ヘッダーのメニューが 1 行に収まるかを見る。
 *
 * 収まらないときは true を返し、ヘッダーはメニューを 2 段目に回して折り返す（項目を隠さない）。
 * 幅は各項目の自然な幅の合計で測るので、1 段・2 段のどちらで表示していても同じ結果になり、
 * 切り替えが行ったり来たりしない。
 */

import { useLayoutEffect, useRef, useState } from 'react';

/** 測り違いで端が詰まらないための余白（px） */
const SLACK = 8;

function px(value: string): number {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

/** 子要素の幅の合計と、その間の隙間 */
function rowWidth(children: HTMLElement[], gap: number): number {
  const widths = children.map((c) => c.offsetWidth);
  return widths.reduce((s, w) => s + w, 0) + gap * Math.max(children.length - 1, 0);
}

/** メニューを 1 行に並べたときに、ヘッダーの幅を超えるか */
export function navNeedsOwnRow(inner: HTMLElement, nav: HTMLElement): boolean {
  const cs = getComputedStyle(inner);
  const avail = inner.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight);
  const parts = [...inner.children].filter(
    (c): c is HTMLElement => c instanceof HTMLElement && c !== nav,
  );
  const navItems = [...nav.children].filter((c): c is HTMLElement => c instanceof HTMLElement);
  const navWidth = rowWidth(navItems, px(getComputedStyle(nav).columnGap));
  const whole = rowWidth([...parts, nav], px(cs.columnGap)) - nav.offsetWidth + navWidth;
  return whole + SLACK > avail;
}

/** `ref` をヘッダーの中身（`.p-header-inner`）に付ける。`key` が変わったら測り直す */
export function useHeaderNavFit(key: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  const [stacked, setStacked] = useState(false);

  useLayoutEffect(() => {
    const inner = ref.current;
    if (!inner) return;
    const measure = () => {
      const nav = inner.querySelector<HTMLElement>('#p-site-nav');
      setStacked(nav ? navNeedsOwnRow(inner, nav) : false);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    // ヘッダーの幅と、名前・ボタンなどの幅（後から出るものもある）が変わったら測り直す
    const ro = new ResizeObserver(measure);
    const watch = () => {
      ro.disconnect();
      ro.observe(inner);
      for (const c of inner.children) ro.observe(c);
      const nav = inner.querySelector('#p-site-nav');
      if (nav) for (const c of nav.children) ro.observe(c);
    };
    watch();
    const mo = new MutationObserver(() => {
      watch();
      measure();
    });
    mo.observe(inner, { childList: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [key]);

  return { ref, stacked };
}
