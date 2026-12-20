/**
 * ポータルのお知らせ一覧の「絞り込み条件」から、配信元・カテゴリ・重要度の選択肢を読む。
 *
 * 2026 年 12 月の更新で、条件は `section.c-accordion` の中の `<details>`（見出しは `<summary>`）に
 * 移った。見出しの文言や入れ物の形に頼らず、チェックボックスの `name`
 * （`sender` / `category` / `importance`）で探す。拡張のオーバーレイの中のものは読まない。
 */

import { PORTAL_DOM } from '../../contract/dom';

/** 絞り込みの選択肢 1 つ */
export interface NewsListFilterOption {
  readonly value: string;
  readonly label: string;
}

/** お知らせ一覧の絞り込みに使える配信元・カテゴリ・重要度 */
export interface ParsedNewsListFilters {
  readonly senders: NewsListFilterOption[];
  readonly categories: NewsListFilterOption[];
  readonly importances: NewsListFilterOption[];
}

type FilterInputName = 'sender' | 'category' | 'importance';

function isOutsideOverlay(el: Element): boolean {
  return !el.closest(`#${PORTAL_DOM.overlayRoot}`);
}

function labelFor(input: HTMLInputElement, doc: Document): string {
  const byFor = input.id ? doc.querySelector(`label[for="${CSS.escape(input.id)}"]`) : null;
  const li = input.closest('li');
  const raw = byFor?.textContent ?? li?.querySelector('label')?.textContent ?? '';
  return raw.replace(/\s+/g, ' ').trim();
}

function readOptions(doc: Document, name: FilterInputName): NewsListFilterOption[] {
  const out: NewsListFilterOption[] = [];
  const seen = new Set<string>();
  for (const input of doc.querySelectorAll<HTMLInputElement>(
    `input[type="checkbox"][name="${name}"]`,
  )) {
    if (!isOutsideOverlay(input)) continue;
    const value = String(input.value ?? '').trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    out.push({ value, label: labelFor(input, doc) || value });
  }
  return out;
}

/** ポータルのページから絞り込みの選択肢を読む。見つからないものは空の配列 */
export function parsePortalNewsListFilters(doc: Document = document): ParsedNewsListFilters {
  return {
    senders: readOptions(doc, 'sender'),
    categories: readOptions(doc, 'category'),
    importances: readOptions(doc, 'importance'),
  };
}
