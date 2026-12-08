import { beforeEach, describe, expect, it } from 'vitest';
import { SK } from '../contract/storage-keys';
import { deletePortalSyncRemote } from './portal-sync-engine';
import { encodePortalSettingsPayloadWire } from './portal-settings-payload';
import {
  calEvent,
  createSyncFixture,
  currentClock,
  FakeDevice,
  FakePortal,
  withEvents,
} from './portal-sync-engine.fixture';
import { splitPortalSyncWire } from './portal-sync-markers';

describe('portal sync engine: joining devices, IDs and migration', () => {
  let portal: FakePortal;
  let pc: FakeDevice;
  let phone: FakeDevice;

  beforeEach(() => {
    ({ portal, pc, phone } = createSyncFixture());
  });

  it('asks before replacing this device with another account’s data, and never leaks it', async () => {
    pc.edit(SK.theme, 'ocean');
    pc.edit(SK.customCalEvents, withEvents(pc, calEvent('mine', 'Private')));
    await pc.sync();

    const otherAccount = new FakePortal();
    const other = new FakeDevice('other', otherAccount);
    other.edit(SK.theme, 'forest');
    await other.sync();

    // 同じブラウザで別の学生がログインした。
    const shared = new FakeDevice('pc', otherAccount);
    shared.doc = pc.doc;
    shared.meta = pc.meta;
    expect(await shared.sync()).toMatchObject({
      ok: false,
      issue: 'needs-choice',
      choice: { kind: 'other-account' },
    });
    expect(shared.value(SK.theme)).toBe('ocean');
    expect(JSON.stringify(otherAccount.rows)).not.toContain('Private');

    await shared.sync('use-remote');
    expect(shared.value(SK.theme)).toBe('forest');
    expect(shared.eventIds()).toEqual([]);
    expect(JSON.stringify(otherAccount.rows)).not.toContain('Private');
    // 置き換える前の内容はバックアップに残っている。
    expect(shared.backups.at(-1)).toEqual(pc.doc);
  });

  it('asks which side to keep when a device with its own settings joins', async () => {
    pc.edit(SK.theme, 'ocean');
    await pc.sync();

    const laptop = new FakeDevice('laptop', portal);
    laptop.doc = {
      [SK.theme]: { s: { t: 0, d: '' }, v: 'sakura' },
      [`${SK.customCalEvents}\u001fevent-local`]: {
        s: { t: 0, d: '' },
        v: calEvent('local', 'Only on laptop'),
      },
    };
    expect(await laptop.sync()).toMatchObject({
      issue: 'needs-choice',
      choice: { kind: 'join', replaced: 1 },
    });
    expect(laptop.value(SK.theme)).toBe('sakura');

    // ポータルに合わせても、この端末にしかない予定は残る。
    await laptop.sync('use-remote');
    expect(laptop.value(SK.theme)).toBe('ocean');
    expect(laptop.eventIds()).toEqual(['local']);
    expect(laptop.backups).toHaveLength(1);
    await pc.sync();
    expect(pc.eventIds()).toEqual(['local']);
  });

  it('lets a joining device push its own settings to everyone', async () => {
    pc.edit(SK.theme, 'ocean');
    await pc.sync();
    const laptop = new FakeDevice('laptop', portal);
    laptop.doc = {
      [SK.theme]: { s: { t: 0, d: '' }, v: 'sakura' },
      [SK.language]: { s: { t: 0, d: '' }, v: 'en' },
    };
    expect(await laptop.sync()).toMatchObject({ issue: 'needs-choice' });
    await laptop.sync('use-local');
    await pc.sync();
    expect(pc.value(SK.theme)).toBe('sakura');
    expect(pc.value(SK.language)).toBe('en');
  });

  it('never overwrites or deletes the anonymous user ID already on the portal', async () => {
    pc.edit(SK.clientUserId, '11111111-1111-4111-8111-111111111111');
    pc.edit(SK.theme, 'ocean');
    await pc.sync();

    // この端末に別の ID がある・ID が無い、どちらで「この端末に合わせる」を選んでも残る。
    for (const own of ['22222222-2222-4222-8222-222222222222', undefined]) {
      const laptop = new FakeDevice('laptop', portal);
      laptop.doc = {
        [SK.theme]: { s: { t: 0, d: '' }, v: 'sakura' },
        ...(own ? { [SK.clientUserId]: { s: { t: 0, d: '' }, v: own } } : {}),
      };
      await laptop.sync('use-local');
      expect(laptop.value(SK.clientUserId)).toBe('11111111-1111-4111-8111-111111111111');
      await pc.sync();
      expect(pc.value(SK.clientUserId)).toBe('11111111-1111-4111-8111-111111111111');
      expect(pc.value(SK.theme)).toBe('sakura');
    }
  });

  it('sends this device’s ID when the portal has none', async () => {
    pc.edit(SK.theme, 'ocean');
    await pc.sync();
    phone.edit(SK.clientUserId, '33333333-3333-4333-8333-333333333333');
    await phone.sync();
    await pc.sync();
    expect(pc.value(SK.clientUserId)).toBe('33333333-3333-4333-8333-333333333333');
  });

  it('does not ask a brand-new device anything', async () => {
    pc.edit(SK.theme, 'ocean');
    await pc.sync();
    expect(await phone.sync()).toMatchObject({ ok: true });
    expect(phone.value(SK.theme)).toBe('ocean');
  });

  it('keeps unsent edits on other devices when sync data is rebuilt', async () => {
    pc.edit(SK.theme, 'ocean');
    await pc.sync();
    await phone.sync();
    portal.activeMarkers().forEach((row) => (row.biko = '~broken'));
    phone.edit(SK.customCalEvents, withEvents(phone, calEvent('p', 'Not sent yet')));

    await pc.sync('restart');
    expect(await phone.sync()).toMatchObject({ ok: true });
    expect(phone.eventIds()).toEqual(['p']);
    await pc.sync();
    expect(pc.eventIds()).toEqual(['p']);
  });

  it('keeps unsent edits on other devices when sync data is deleted and turned back on', async () => {
    pc.edit(SK.theme, 'ocean');
    await pc.sync();
    await phone.sync();
    await deletePortalSyncRemote(pc.io);
    phone.edit(SK.language, 'en');

    await pc.sync('resume');
    expect(await phone.sync()).toMatchObject({ ok: true });
    expect(phone.value(SK.language)).toBe('en');
    await pc.sync();
    expect(pc.value(SK.language)).toBe('en');
  });

  it('after migrating, prefers the portal over the cached copy but keeps new edits', async () => {
    pc.edit(SK.theme, 'ocean');
    pc.edit(SK.customCalEvents, withEvents(pc, calEvent('kept', 'Still there')));
    await pc.sync();

    const migrated = new FakeDevice('old', portal);
    migrated.meta = { ...migrated.meta, adoptRemote: true };
    migrated.doc = {
      [SK.theme]: { s: { t: 0, d: '' }, v: 'stale' },
      [`${SK.customCalEvents}\u001fevent-gone`]: {
        s: { t: 0, d: '' },
        v: calEvent('gone', 'Deleted elsewhere long ago'),
      },
    };
    migrated.edit(SK.language, 'ko');
    expect(await migrated.sync()).toMatchObject({ ok: true });
    expect(migrated.value(SK.theme)).toBe('ocean');
    expect(migrated.value(SK.language)).toBe('ko');
    expect(migrated.eventIds()).toEqual(['kept']);
    expect(migrated.backups).toHaveLength(1);
  });

  it('backs up before another device’s change overwrites this one', async () => {
    pc.edit(SK.theme, 'ocean');
    await pc.sync();
    await phone.sync();
    phone.edit(SK.theme, 'forest');
    await phone.sync();
    const before = pc.doc;
    await pc.sync();
    expect(pc.value(SK.theme)).toBe('forest');
    expect(pc.backups.at(-1)).toEqual(before);
  });

  it('reads data written by older versions and upgrades it in place', async () => {
    const wire = await encodePortalSettingsPayloadWire({
      updatedAt: currentClock() - 10_000,
      storage: { [SK.theme]: 'sakura', [SK.language]: 'ko' },
    });
    splitPortalSyncWire(wire).forEach((biko, index) =>
      portal.rows.push({
        id: `legacy-${index}`,
        version: 1,
        linkNo: 10 + index,
        midashi: `__KCGLMS::${index}`,
        url: `https://home.kcg.ac.jp/portal/_kcglms/${index}`,
        biko,
        order: -1,
        delFlg: false,
      }),
    );
    pc.edit(SK.language, 'en');
    await pc.sync();
    expect(pc.value(SK.theme)).toBe('sakura');
    expect(pc.value(SK.language)).toBe('en');
    expect(portal.activeMarkers().every((row) => /\/_kcglms\/\d+\/\w+\/\d+$/.test(row.url))).toBe(
      true,
    );
  });

  it('reports what it received and sent', async () => {
    pc.edit(SK.theme, 'ocean');
    expect(await pc.sync()).toMatchObject({ ok: true, sent: { [SK.theme]: 1 } });
    phone.edit(SK.customCalEvents, withEvents(phone, calEvent('x', 'From phone')));
    expect(await phone.sync()).toMatchObject({
      ok: true,
      received: { [SK.theme]: 1 },
      sent: { [SK.customCalEvents]: 1 },
    });
    expect(await pc.sync()).toMatchObject({
      ok: true,
      received: { [SK.customCalEvents]: 1 },
      sent: {},
    });
  });

  it('does not write when nothing changed', async () => {
    pc.edit(SK.theme, 'ocean');
    expect(await pc.sync()).toMatchObject({ ok: true, wrote: true });
    expect(await pc.sync()).toMatchObject({ ok: true, wrote: false });
    expect(await phone.sync()).toMatchObject({ ok: true, wrote: false });
  });

  it('reports when the data does not fit in My Links', async () => {
    // 圧縮が効かないよう、ばらばらな文字列で埋める。
    let seed = 7;
    const noise = (length: number) =>
      Array.from({ length }, () => {
        seed = (seed * 48271) % 2147483647;
        return String.fromCharCode(0x4e00 + (seed % 2000));
      }).join('');
    const huge = Array.from({ length: 100 }, (_, i) => ({
      ...calEvent(`e${i}`, noise(80)),
      note: noise(200),
    }));
    pc.edit(SK.customCalEvents, { schemaVersion: 1, events: huge });
    const result = await pc.sync();
    expect(result).toMatchObject({ ok: false, issue: 'over-capacity' });
    expect(pc.eventIds()).toHaveLength(100);
    expect(portal.activeMarkers()).toHaveLength(0);
  });
});
