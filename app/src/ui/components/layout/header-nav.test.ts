// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { HOME2_TOP_PAGE_URL } from '../../../contract/origins';
import { messagesForLanguage } from '../../../domain/i18n/messages';
import { localizeHome2NavItems, readHostNavItems } from './header-nav';

const t = messagesForLanguage('ja');

const PORTAL_MENU = `
<ul class="nav navbar-nav">
  <li><a href="/portal/Top">ホーム</a></li>
  <li><a href="#">noop</a></li>
  <li><a href="javascript:void(0)">js</a></li>
  <li class="dropdown"><a class="dropdown-toggle" href="#">学習 <b class="caret"></b></a>
    <ul class="dropdown-menu">
      <li><a href="/portal/Kyuko" target="_blank" title="t1">休講</a></li>
      <li><a href="/portal/Hoko">補講</a></li>
      <li><a href="#">x</a></li>
    </ul></li>
  <li class="dropdown"><a class="dropdown-toggle" href="#">単独</a>
    <ul class="dropdown-menu"><li><a href="/portal/One">One</a></li></ul></li>
  <li class="dropdown"><a class="dropdown-toggle" href="#">空</a>
    <ul class="dropdown-menu"><li><a href="#">x</a></li></ul></li>
  <li class="logoff"><a href="/portal/Logoff">ログオフ</a></li>
</ul>`;

const HOME2_MENU = `
<div id="NavigationMenu"><ul class="level1">
  <li><a href="/Top.aspx">ホーム</a></li>
  <li><a href="JavaScript:void(0)">js</a></li>
  <li class="has-popup"><a href="#">キャンパスプランポータル</a>
    <ul class="level2"><li><a href="/a">A</a></li><li><a href="/b">B</a></li></ul></li>
  <li class="has-popup"><a href="#">実験中</a><ul class="level2"><li><a href="/x">X</a></li></ul></li>
  <li class="has-popup"><a href="#">単独</a><ul class="level2"><li><a href="/one">One</a></li></ul></li>
  <li><a href="/mail">KCG WebMail</a></li>
</ul></div>`;

describe('readHostNavItems (portal)', () => {
  beforeEach(() => {
    document.body.innerHTML = `${PORTAL_MENU}<div id="portal-overlay"><ul class="nav navbar-nav"><li><a href="/inside">inside</a></li></ul></div>`;
  });

  it('reads links and dropdowns, skipping logoff and dead links', () => {
    const items = readHostNavItems('portal');
    expect(items).toEqual([
      { type: 'link', label: 'ホーム', href: '/portal/Top', target: '', title: '' },
      {
        type: 'group',
        label: '学習',
        items: [
          { type: 'link', label: '休講', href: '/portal/Kyuko', target: '_blank', title: 't1' },
          { type: 'link', label: '補講', href: '/portal/Hoko', target: '', title: '' },
        ],
      },
      { type: 'link', label: 'One', href: '/portal/One', target: '', title: '' },
    ]);
  });
});

describe('readHostNavItems (home2)', () => {
  beforeEach(() => {
    document.body.innerHTML = HOME2_MENU;
  });

  it('reads Home2 menus and ignores JavaScript links in any case', () => {
    const items = readHostNavItems('home2-mail');
    expect(items.map((i) => i.label)).toEqual([
      'ホーム',
      'キャンパスプランポータル',
      '実験中',
      '単独',
      'KCG WebMail',
    ]);
  });

  it('localizes Home2 items, hides experimental entries even with one item, and flattens single items', () => {
    const items = localizeHome2NavItems(readHostNavItems('home2-mail'), t);
    expect(items).toEqual([
      { type: 'link', label: t.common.home, href: HOME2_TOP_PAGE_URL, target: '', title: '' },
      {
        type: 'group',
        label: t.header.portal,
        items: [
          { type: 'link', label: 'A', href: '/a', target: '', title: '' },
          { type: 'link', label: 'B', href: '/b', target: '', title: '' },
        ],
      },
      { type: 'link', label: 'One', href: '/one', target: '', title: '' },
    ]);
  });

  it('returns nothing when the menu is inside the overlay', () => {
    document.body.innerHTML = `<div id="portal-overlay">${HOME2_MENU}</div>`;
    expect(readHostNavItems('home2-mail')).toEqual([]);
  });
});
