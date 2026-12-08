/** @vitest-environment jsdom */

import { beforeEach, describe, expect, it } from 'vitest';
import { PORTAL_DOM } from '../../contract/dom';
import { parsePortalNewsListFilters } from './news-list-filters';

const filterSection = `
  <section>
    <h2 class="title">絞り込み条件</h2>
    <div class="mat">
      <h3>配信元</h3>
      <ul class="checkList">
        <li><input type="checkbox" name="sender" value="01"><label> 教務 課 </label></li>
        <li><input type="checkbox" name="sender" value="02"></li>
        <li><input type="checkbox" name="sender" value=" "><label>空</label></li>
      </ul>
    </div>
    <div class="mat">
      <h3>カテゴリ</h3>
      <ul class="checkList">
        <li><input type="checkbox" name="category" value="c1"><label>授業</label></li>
      </ul>
    </div>
  </section>`;

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('parsePortalNewsListFilters', () => {
  it('reads senders and categories from the page filter block', () => {
    document.body.innerHTML = filterSection;
    expect(parsePortalNewsListFilters()).toEqual({
      senders: [
        { value: '01', label: '教務 課' },
        { value: '02', label: '02' },
      ],
      categories: [{ value: 'c1', label: '授業' }],
    });
  });

  it('ignores the copy inside the extension overlay', () => {
    document.body.innerHTML = `<div id="${PORTAL_DOM.overlayRoot}">${filterSection}</div>`;
    expect(parsePortalNewsListFilters()).toEqual({ senders: [], categories: [] });
  });

  it('returns empty lists when the block is missing', () => {
    document.body.innerHTML = '<section><h2>別の見出し</h2></section>';
    expect(parsePortalNewsListFilters()).toEqual({ senders: [], categories: [] });
  });
});
