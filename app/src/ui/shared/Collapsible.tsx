/**
 * 中身を高さのアニメーションで開け閉めする入れ物。
 *
 * 閉じる動きを見せるため、閉じているあいだも中身は DOM に残し、`inert` で操作と読み上げから外す。
 * 見た目は `styles/overlay/11-utilities.css` の `.p-collapsible`（OS で動きを減らす設定にしていると動かさない）。
 */

import type { ReactNode } from 'react';

/** `open` に合わせて中身を開け閉めする（閉じているときは触れず、読み上げもしない） */
export function Collapsible({
  open,
  id,
  className,
  children,
}: {
  open: boolean;
  /** 開閉ボタンの `aria-controls` から指すときの id */
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const classes = ['p-collapsible', open ? 'is-open' : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return (
    <div id={id} className={classes} inert={!open}>
      <div className="p-collapsible__inner">{children}</div>
    </div>
  );
}
