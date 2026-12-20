/** @vitest-environment jsdom */

import { beforeEach, describe, expect, it } from 'vitest';
import { PORTAL_DOM } from '../../contract/dom';
import { parsePortalNewsListFilters } from './news-list-filters';

/** 2026 年 12 月の更新後の形（アコーディオンの中の details） */
const filterSection = `
  <section class="c-accordion is-sp-only">
    <div class="c-accordion__body">
      <div class="mat">
        <details>
          <summary class="summary-news">配信元で選択</summary>
          <ul class="checkList">
            <li><input type="checkbox" id="nhb-001" name="sender" value="教務課"><label for="nhb-001"> 教務 課 </label></li>
            <li><input type="checkbox" id="nhb-002" name="sender" value="02"></li>
            <li><input type="checkbox" name="sender" value=" "><label>空</label></li>
            <li><input type="checkbox" name="sender" value="教務課"><label>重複</label></li>
          </ul>
        </details>
      </div>
      <div class="mat">
        <details>
          <summary class="summary-news">カテゴリで選択</summary>
          <ul class="checkList">
            <li><input type="checkbox" id="cat-001" name="category" value="001"><label for="cat-001">学校より / School Announcements</label></li>
          </ul>
        </details>
      </div>
      <div class="mat">
        <details>
          <summary class="summary-news">重要度で選択</summary>
          <ul class="checkList">
            <li><input type="checkbox" id="imp-02" name="importance" value="02"><label for="imp-02">重要</label></li>
            <li><input type="checkbox" id="imp-03" name="importance" value="03"><label for="imp-03">緊急</label></li>
          </ul>
        </details>
      </div>
    </div>
  </section>`;

const empty = { senders: [], categories: [], importances: [] };

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('parsePortalNewsListFilters', () => {
  it('reads senders, categories and importance levels by input name', () => {
    document.body.innerHTML = filterSection;
    expect(parsePortalNewsListFilters()).toEqual({
      senders: [
        { value: '教務課', label: '教務 課' },
        { value: '02', label: '02' },
      ],
      categories: [{ value: '001', label: '学校より / School Announcements' }],
      importances: [
        { value: '02', label: '重要' },
        { value: '03', label: '緊急' },
      ],
    });
  });

  it('ignores the copy inside the extension overlay', () => {
    document.body.innerHTML = `<div id="${PORTAL_DOM.overlayRoot}">${filterSection}</div>`;
    expect(parsePortalNewsListFilters()).toEqual(empty);
  });

  it('returns empty lists when the block is missing', () => {
    document.body.innerHTML = '<section><h2>別の見出し</h2></section>';
    expect(parsePortalNewsListFilters()).toEqual(empty);
  });
});
