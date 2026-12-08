/**
 * 要素 1 つに実行時のスタイルを当てる（インラインの style 属性を使わずに、id を付けた CSS で当てる）。
 *
 * ページの CSP がインラインの style を禁じていても効くように、
 * 実行時の CSS（`platform/runtime-css`）に書く。
 */

import { removeRuntimeCss, upsertRuntimeCss } from '../../platform/runtime-css';

let runtimeElementSeq = 0;

function escapeId(id: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(id);
  return id.replace(/[^A-Za-z0-9_-]/g, '\\$&');
}

function ensureRuntimeElementId(el: HTMLElement): string {
  if (el.id) return el.id;
  runtimeElementSeq += 1;
  el.id = `kcg-runtime-style-${runtimeElementSeq}`;
  return el.id;
}

/** 要素に CSS の宣言を当てる。scope ごとに別々に当てたり外したりできる */
export function setRuntimeElementCss(el: HTMLElement, scope: string, declarations: string): void {
  const id = ensureRuntimeElementId(el);
  upsertRuntimeCss(`runtime-element:${id}:${scope}`, `#${escapeId(id)}{${declarations}}`);
}

/** setRuntimeElementCss で当てた scope の宣言を外す */
export function clearRuntimeElementCss(el: HTMLElement, scope: string): void {
  if (!el.id) return;
  removeRuntimeCss(`runtime-element:${el.id}:${scope}`);
}
