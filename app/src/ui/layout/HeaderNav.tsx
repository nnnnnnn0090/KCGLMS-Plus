/**
 * ヘッダーのナビ（リンクと、ドロップダウンのグループ）。
 */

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

function NavGroupItem({ item }: { item: NavGroup }) {
  return (
    <details className="p-nav-dd">
      <summary className="p-nav-btn p-nav-dd-sum">{item.label}</summary>
      <div className="p-nav-dd-panel">
        {item.items.map((sub, i) => (
          <NavLinkItem key={i} item={sub} />
        ))}
      </div>
    </details>
  );
}

/** ヘッダーのメニュー。項目がなければ何も出さない。 */
export function HeaderNav({ items, label }: { items: NavItem[]; label: string }) {
  if (items.length === 0) return null;
  return (
    <nav className="p-site-nav" id="p-site-nav" aria-label={label}>
      {items.map((item, i) =>
        item.type === 'link' ? (
          <NavLinkItem key={i} item={item} />
        ) : (
          <NavGroupItem key={i} item={item} />
        ),
      )}
    </nav>
  );
}
