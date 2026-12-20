/**
 * ヘッダーのナビ（リンクと、ドロップダウンのグループ）。
 *
 * ドロップダウンは 1 つだけ開く。外を押す・Esc・中のリンクを押すと閉じる。
 * 画面の右端からはみ出すときは、右端にそろえて開く。
 */

import { useEffect, useRef, type SyntheticEvent } from 'react';
import { resolveHref, type NavGroup, type NavItem, type NavLink } from './header-nav';

function NavLinkItem({ item }: { item: NavLink }) {
  const href = resolveHref(item.href);
  const isBlank = item.target && item.target !== '_self';
  return (
    <a
      className="p-nav-btn"
      href={href}
      target={isBlank ? item.target : undefined}
      rel={isBlank ? 'noopener noreferrer' : undefined}
      title={item.title || undefined}
    >
      {item.label}
    </a>
  );
}

/** 開いたパネルが画面の右からはみ出すなら、右端にそろえる */
function alignPanel(details: HTMLDetailsElement): void {
  details.classList.remove('is-align-end');
  const panel = details.querySelector<HTMLElement>('.p-nav-dd-panel');
  if (!panel) return;
  const margin = 8;
  if (panel.getBoundingClientRect().right > document.documentElement.clientWidth - margin) {
    details.classList.add('is-align-end');
  }
}

function NavGroupItem({
  item,
  onToggle,
}: {
  item: NavGroup;
  onToggle: (e: SyntheticEvent<HTMLDetailsElement>) => void;
}) {
  return (
    <details className="p-nav-dd" onToggle={onToggle}>
      <summary className="p-nav-btn p-nav-dd-sum">{item.label}</summary>
      <div className="p-nav-dd-panel">
        {item.items.map((sub, i) => (
          <NavLinkItem key={i} item={sub} />
        ))}
      </div>
    </details>
  );
}

function openGroups(nav: HTMLElement | null): HTMLDetailsElement[] {
  return nav ? [...nav.querySelectorAll<HTMLDetailsElement>('details.p-nav-dd[open]')] : [];
}

/** ヘッダーのメニュー。項目がなければ何も出さない。 */
export function HeaderNav({ items, label }: { items: NavItem[]; label: string }) {
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const closeAll = () => openGroups(navRef.current).forEach((d) => (d.open = false));
    const onPointerDown = (e: PointerEvent) => {
      const nav = navRef.current;
      if (!nav) return;
      const path = e.composedPath();
      for (const d of openGroups(nav)) {
        if (!path.includes(d)) d.open = false;
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const open = openGroups(navRef.current);
      if (open.length === 0) return;
      closeAll();
      open[0]?.querySelector<HTMLElement>('summary')?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  if (items.length === 0) return null;

  const onGroupToggle = (e: SyntheticEvent<HTMLDetailsElement>) => {
    const details = e.currentTarget;
    if (!details.open) return;
    // 開いたら、ほかのグループは閉じる
    for (const d of openGroups(navRef.current)) {
      if (d !== details) d.open = false;
    }
    alignPanel(details);
  };

  return (
    <nav
      ref={navRef}
      className="p-site-nav"
      id="p-site-nav"
      aria-label={label}
      onClick={(e) => {
        // パネルの中のリンクを押したら閉じる（新しいタブで開くリンクでも残らないように）
        const link = (e.target as Element).closest('.p-nav-dd-panel a');
        if (link) link.closest('details')?.removeAttribute('open');
      }}
    >
      {items.map((item, i) =>
        item.type === 'link' ? (
          <NavLinkItem key={i} item={item} />
        ) : (
          <NavGroupItem key={i} item={item} onToggle={onGroupToggle} />
        ),
      )}
    </nav>
  );
}
