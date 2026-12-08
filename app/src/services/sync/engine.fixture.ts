/**
 * portal-sync-engine のテスト用の偽物（ポータルのマイリンク API と端末）。
 * テストファイルが長くなりすぎないよう、二つのテストファイルで共有する。
 */

import { SK } from '../../contract/storage-keys';
import {
  pickPortalSyncDocKeys,
  portalSyncDocToStorage,
  stampPortalSyncChange,
  type PortalSyncDoc,
} from '../../domain/sync/doc';
import type { PortalSyncLedgerMeta } from '../../platform/storage/portal-sync-ledger';
import { runPortalSync, type PortalSyncIo, type PortalSyncMode } from './engine';
import { isPortalSettingsMarkerLink } from './markers';
import { PortalUserLinksError } from '../portal/user-html-link';
import { type PortalUserLink } from '../../domain/portal/user-link';

/** ポータルの「マイリンク」API の代わり（id 単位で上書き、新規行に id を振る） */
export class FakePortal {
  rows: PortalUserLink[] = [];
  private nextId = 1;
  offline = false;

  async fetch(): Promise<PortalUserLink[]> {
    if (this.offline) throw new PortalUserLinksError('offline', 'network');
    return this.rows.map((row) => ({ ...row }));
  }

  async save(links: readonly PortalUserLink[]): Promise<void> {
    if (this.offline) throw new PortalUserLinksError('offline', 'network');
    for (const link of links) {
      if (!link.id) {
        if (link.delFlg) continue;
        this.rows.push({ ...link, id: `row-${this.nextId++}` });
        continue;
      }
      const index = this.rows.findIndex((row) => row.id === link.id);
      if (index >= 0) this.rows[index] = { ...link };
    }
  }

  activeMarkers(): PortalUserLink[] {
    return this.rows.filter((row) => !row.delFlg && isPortalSettingsMarkerLink(row));
  }
}

let clock = 1_800_000_000_000;

/** 偽の端末が編集に使う時刻（編集のたびに 1 秒進む） */
export function currentClock(): number {
  return clock;
}
let idCounter = 0;

export class FakeDevice {
  doc: PortalSyncDoc = {};
  backups: PortalSyncDoc[] = [];
  meta: PortalSyncLedgerMeta = { version: 1, space: null, adoptRemote: false, syncedClock: 0 };
  readonly io: PortalSyncIo;

  constructor(
    readonly name: string,
    readonly portal: FakePortal,
  ) {
    this.io = {
      fetchLinks: () => this.portal.fetch(),
      saveLinks: (links) => this.portal.save(links),
      withLock: (task) => task(),
      readLocal: async () => ({ doc: this.doc, meta: this.meta }),
      commitLocal: async (doc, keys) => {
        const keep = Object.fromEntries(
          Object.entries(this.doc).filter(([id]) => {
            return Object.keys(pickPortalSyncDocKeys({ [id]: this.doc[id] }, keys)).length === 0;
          }),
        );
        this.doc = { ...keep, ...pickPortalSyncDocKeys(doc, keys) };
      },
      backupLocal: async () => {
        this.backups.push(this.doc);
      },
      updateMeta: async (patch) => {
        this.meta = { ...this.meta, ...patch };
        return this.meta;
      },
      newId: () => `id${(idCounter += 1).toString(36)}`,
    };
  }

  value(key: string): unknown {
    return portalSyncDocToStorage(this.doc).values[key];
  }

  edit(key: string, next: unknown): void {
    clock += 1000;
    const entries = stampPortalSyncChange(key, this.value(key), next, { t: clock, d: this.name });
    this.doc = { ...this.doc, ...entries };
  }

  eventIds(): string[] {
    const value = this.value(SK.customCalEvents) as { events?: { id: string }[] } | undefined;
    return (value?.events ?? []).map((item) => item.id.replace(/^event-/, ''));
  }

  sync(mode: PortalSyncMode = 'normal') {
    return runPortalSync(this.io, mode);
  }
}

export function calEvent(id: string, title: string) {
  const at = new Date(clock).toISOString();
  return {
    id: `event-${id}`,
    title,
    kind: 'once',
    date: '2026-11-01',
    createdAt: at,
    updatedAt: at,
  };
}

export function withEvents(device: FakeDevice, ...items: ReturnType<typeof calEvent>[]) {
  const current = (device.value(SK.customCalEvents) as { events?: unknown[] } | undefined)?.events;
  return { schemaVersion: 1, events: [...(current ?? []), ...items] };
}

/** 毎回同じ状態から始める: 利用者自身のリンクが 1 件あるポータルと、PC・スマホの 2 端末 */
export function createSyncFixture(): { portal: FakePortal; pc: FakeDevice; phone: FakeDevice } {
  const portal = new FakePortal();
  portal.rows.push({
    id: 'user-1',
    version: 1,
    linkNo: 1,
    midashi: 'My favourite site',
    url: 'https://example.com/',
    biko: '',
    order: 0,
    delFlg: false,
  });
  return { portal, pc: new FakeDevice('pc', portal), phone: new FakeDevice('phone', portal) };
}
