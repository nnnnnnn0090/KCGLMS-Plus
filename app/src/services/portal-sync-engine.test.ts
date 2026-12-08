import { beforeEach, describe, expect, it } from 'vitest';
import { SK } from '../contract/storage-keys';
import { deletePortalSyncRemote, runPortalSync } from './portal-sync-engine';
import {
  calEvent,
  createSyncFixture,
  FakeDevice,
  FakePortal,
  withEvents,
} from './portal-sync-engine.fixture';
import { PortalUserLinksError } from './user-html-link';

describe('portal sync engine', () => {
  let portal: FakePortal;
  let pc: FakeDevice;
  let phone: FakeDevice;

  beforeEach(() => {
    ({ portal, pc, phone } = createSyncFixture());
  });

  it('keeps changes made to different settings on different devices', async () => {
    pc.edit(SK.theme, 'ocean');
    await pc.sync();
    await phone.sync();
    phone.edit(SK.language, 'en');
    pc.edit(SK.calendarWeekStart, 'sunday');
    await phone.sync();
    await pc.sync();
    await phone.sync();

    for (const device of [pc, phone]) {
      expect(device.value(SK.theme)).toBe('ocean');
      expect(device.value(SK.language)).toBe('en');
      expect(device.value(SK.calendarWeekStart)).toBe('sunday');
    }
  });

  it('keeps events added on both devices and propagates deletions', async () => {
    await pc.sync();
    await phone.sync();
    pc.edit(SK.customCalEvents, withEvents(pc, calEvent('a', 'Lab')));
    phone.edit(SK.customCalEvents, withEvents(phone, calEvent('b', 'Club')));
    await pc.sync();
    await phone.sync();
    await pc.sync();
    expect(pc.eventIds().sort()).toEqual(['a', 'b']);
    expect(phone.eventIds().sort()).toEqual(['a', 'b']);

    phone.edit(SK.customCalEvents, { schemaVersion: 1, events: [] });
    await phone.sync();
    await pc.sync();
    expect(pc.eventIds()).toEqual([]);
  });

  it('converges after two devices save at the same moment', async () => {
    await pc.sync();
    await phone.sync();
    pc.edit(SK.theme, 'forest');
    phone.edit(SK.customCalEvents, withEvents(phone, calEvent('p', 'Phone only')));

    // phone が取得してから保存するまでの間に、pc の同期が丸ごと割り込む。
    let interleaved = false;
    const save = phone.io.saveLinks;
    phone.io.saveLinks = async (links) => {
      if (!interleaved) {
        interleaved = true;
        await pc.sync();
      }
      await save(links);
    };
    await phone.sync();
    phone.io.saveLinks = save;

    await pc.sync();
    await phone.sync();
    for (const device of [pc, phone]) {
      expect(device.value(SK.theme)).toBe('forest');
      expect(device.eventIds()).toEqual(['p']);
    }
  });

  it('never touches the user’s normal links', async () => {
    pc.edit(SK.theme, 'ocean');
    await pc.sync();
    const userLink = portal.rows.find((row) => row.id === 'user-1');
    expect(userLink).toMatchObject({ midashi: 'My favourite site', delFlg: false });
    await deletePortalSyncRemote(pc.io);
    expect(portal.rows.find((row) => row.id === 'user-1')?.delFlg).toBe(false);
    expect(portal.activeMarkers()).toHaveLength(0);
  });

  it('does not change anything when the portal cannot be reached', async () => {
    pc.edit(SK.theme, 'ocean');
    portal.offline = true;
    const result = await pc.sync();
    expect(result).toMatchObject({ ok: false, issue: 'network' });
    expect(pc.value(SK.theme)).toBe('ocean');
    expect(pc.meta.syncedClock).toBe(0);
  });

  it('reports the real cause instead of a generic network error', async () => {
    portal.fetch = async () => {
      throw new PortalUserLinksError('load: HTTP 503', 'network', 503);
    };
    expect(await pc.sync()).toEqual({ ok: false, issue: 'network', detail: 'load: HTTP 503' });

    const broken = new FakeDevice('broken', new FakePortal());
    broken.io.readLocal = async () => {
      throw new TypeError('storage is unavailable');
    };
    expect(await broken.sync()).toEqual({
      ok: false,
      issue: 'unexpected',
      detail: 'TypeError: storage is unavailable',
    });
  });

  it('reports a rejected save with the portal’s message', async () => {
    pc.edit(SK.theme, 'ocean');
    portal.save = async () => {
      throw new PortalUserLinksError('save: HTTP 400 URL is too long', 'rejected', 400);
    };
    expect(await pc.sync()).toEqual({
      ok: false,
      issue: 'save-failed',
      detail: 'save: HTTP 400 URL is too long',
    });
  });

  it('refuses to overwrite sync data it cannot read', async () => {
    portal.rows.push({
      id: 'broken',
      version: 1,
      linkNo: 9,
      midashi: '__KCGLMS::0',
      url: 'https://home.kcg.ac.jp/portal/_kcglms/0',
      biko: '~not-decryptable',
      order: -1,
      delFlg: false,
    });
    pc.edit(SK.theme, 'ocean');
    expect(await pc.sync()).toEqual({ ok: false, issue: 'unreadable' });
    expect(portal.rows.find((row) => row.id === 'broken')?.biko).toBe('~not-decryptable');

    // 利用者が「この端末の内容で作り直す」を選んだときだけ上書きする。
    expect(await runPortalSync(pc.io, 'restart')).toMatchObject({ ok: true, wrote: true });
    await phone.sync();
    expect(phone.value(SK.theme)).toBe('ocean');
  });

  it('asks before recreating data that was deleted from another device', async () => {
    pc.edit(SK.theme, 'ocean');
    await pc.sync();
    await phone.sync();
    await deletePortalSyncRemote(phone.io);

    expect(await pc.sync()).toEqual({ ok: false, issue: 'remote-missing' });
    expect(portal.activeMarkers()).toHaveLength(0);
  });
});
