// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { HeaderNav } from './HeaderNav';
import type { NavItem } from './header-nav';
import { navNeedsOwnRow } from './useHeaderNavFit';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: ReturnType<typeof createRoot> | null = null;

const ITEMS: NavItem[] = [
  { type: 'link', label: 'ホーム', href: '/portal/' },
  {
    type: 'group',
    label: '時間割参照',
    items: [
      { type: 'link', label: '時間割参照（学生）', href: '/portal/a', target: 'sso_1' },
      { type: 'link', label: '時間割参照（全体）', href: '/portal/b', target: 'sso_2' },
    ],
  },
  {
    type: 'group',
    label: '出欠',
    items: [
      { type: 'link', label: '出欠登録', href: '/portal/c' },
      { type: 'link', label: '出欠参照', href: '/portal/d' },
    ],
  },
];

function render() {
  document.body.innerHTML = '<div id="out"></div><button id="outside"></button>';
  root = createRoot(document.getElementById('out')!);
  act(() => root!.render(<HeaderNav items={ITEMS} label="menu" />));
  const groups = [...document.querySelectorAll<HTMLDetailsElement>('details.p-nav-dd')];
  const open = (d: HTMLDetailsElement) =>
    act(() => {
      d.open = true;
      d.dispatchEvent(new Event('toggle'));
    });
  return { groups, open };
}

afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

describe('HeaderNav のドロップダウン', () => {
  it('開くのは 1 つだけ', () => {
    const { groups, open } = render();
    open(groups[0]!);
    open(groups[1]!);
    expect(groups.map((g) => g.open)).toEqual([false, true]);
  });

  it('外を押すと閉じ、中を押しても閉じない', () => {
    const { groups, open } = render();
    open(groups[0]!);
    act(() => {
      groups[0]!
        .querySelector('summary')!
        .dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    });
    expect(groups[0]!.open).toBe(true);
    act(() => {
      document
        .getElementById('outside')!
        .dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    });
    expect(groups[0]!.open).toBe(false);
  });

  it('Esc で閉じる', () => {
    const { groups, open } = render();
    open(groups[1]!);
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(groups[1]!.open).toBe(false);
  });

  it('中のリンクを押すと閉じる（新しいタブで開くリンクでも）', () => {
    const { groups, open } = render();
    open(groups[0]!);
    const link = groups[0]!.querySelector<HTMLAnchorElement>('.p-nav-dd-panel a')!;
    expect(link.target).toBe('sso_1');
    link.addEventListener('click', (e) => e.preventDefault());
    act(() => link.click());
    expect(groups[0]!.open).toBe(false);
  });
});

describe('navNeedsOwnRow', () => {
  function box(width: number, children: HTMLElement[] = []): HTMLElement {
    const el = document.createElement('div');
    Object.defineProperty(el, 'offsetWidth', { value: width });
    el.append(...children);
    return el;
  }

  function header(innerWidth: number, navItemWidths: number[]) {
    const nav = box(
      100,
      navItemWidths.map((w) => box(w)),
    );
    nav.id = 'p-site-nav';
    const inner = box(innerWidth, [box(120), nav, box(300)]);
    Object.defineProperty(inner, 'clientWidth', { value: innerWidth });
    document.body.replaceChildren(inner);
    return { inner, nav };
  }

  it('項目の自然な幅の合計がヘッダーに収まらなければ 2 段目に回す', () => {
    const { inner, nav } = header(1100, [80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80]);
    expect(navNeedsOwnRow(inner, nav)).toBe(true);
  });

  it('収まるなら 1 行のまま', () => {
    const { inner, nav } = header(1100, [80, 80, 80]);
    expect(navNeedsOwnRow(inner, nav)).toBe(false);
  });
});
