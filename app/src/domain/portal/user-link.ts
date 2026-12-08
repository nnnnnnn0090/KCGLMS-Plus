/**
 * ポータルの「マイリンク」1 件の形と、その読み取り・組み立て。通信はしない。
 *
 * マイリンクは利用者のショートカットに使うほか、拡張の設定の同期にも使う（`services/sync`）。
 */

import { isRecord } from '../../lib/is-record';

/** マイリンク 1 件（ポータルの API の形のまま） */
export interface PortalUserLink {
  id: string;
  version: number | string;
  linkNo: number;
  midashi: string;
  url: string;
  biko: string;
  order: number;
  delFlg: boolean;
}

/** API の 1 行をマイリンクとして読む。見出しか URL がない、番号が読めないものは null */
export function parsePortalUserLink(x: unknown): PortalUserLink | null {
  if (!isRecord(x)) return null;
  if (typeof x.midashi !== 'string' || typeof x.url !== 'string') return null;
  const linkNo = typeof x.linkNo === 'number' ? x.linkNo : Number(x.linkNo);
  if (!Number.isFinite(linkNo)) return null;
  const order = typeof x.order === 'number' ? x.order : Number(x.order ?? 0);
  return {
    id: String(x.id ?? ''),
    version: typeof x.version === 'number' || typeof x.version === 'string' ? x.version : '',
    linkNo,
    midashi: x.midashi.trim(),
    url: x.url.trim(),
    biko: typeof x.biko === 'string' ? x.biko : '',
    order: Number.isFinite(order) ? order : 0,
    delFlg: x.delFlg === true,
  };
}

/** API の応答をマイリンクの一覧として読む（読めない行は除く） */
export function parsePortalUserLinks(raw: unknown): PortalUserLink[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(parsePortalUserLink).filter((x): x is PortalUserLink => x !== null);
}

/** 削除の印が付いていないもの */
export function activePortalUserLinks(links: readonly PortalUserLink[]): PortalUserLink[] {
  return links.filter((link) => !link.delFlg);
}

/** 新しいマイリンクに付ける番号（いまの最大 + 1） */
export function nextPortalLinkNo(links: readonly PortalUserLink[]): number {
  let max = 0;
  for (const link of links) {
    if (link.linkNo > max) max = link.linkNo;
  }
  return max + 1;
}

/** Profile 画面と同じく、新規で delFlg かつ id 空の行は送らない */
export function buildPortalUserLinkSavePayload(links: readonly PortalUserLink[]): PortalUserLink[] {
  return links.filter((link) => !(link.delFlg && !link.id));
}

/** 新しく追加するマイリンク（id と版は保存したときにポータルが付ける） */
export function createPortalUserLinkDraft(
  links: readonly PortalUserLink[],
  midashi: string,
  url: string,
  biko = '',
): PortalUserLink {
  return {
    id: '',
    version: '',
    delFlg: false,
    linkNo: nextPortalLinkNo(links),
    midashi,
    url,
    biko,
    order: 0,
  };
}
