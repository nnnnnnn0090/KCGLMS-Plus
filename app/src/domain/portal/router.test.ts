import { afterEach, describe, expect, it, vi } from 'vitest';
import { PAGE } from '../../contract/storage-keys';
import { PORTAL_HOSTNAME } from '../../contract/origins';
import { matchPortalRoute, portalScreenOfPath } from './router';

describe('portalScreenOfPath', () => {
  it('treats /portal, /portal/ and /portal/Home as home', () => {
    for (const p of ['/portal', '/portal/', '/portal/Home', '/portal/Home/']) {
      expect(portalScreenOfPath(p)).toEqual({ key: 'home' });
    }
  });

  it('knows the other screens, including cabinet sub pages', () => {
    expect(portalScreenOfPath('/portal/News')).toEqual({ key: 'newsList' });
    expect(portalScreenOfPath('/portal/KyukoHokoEtc')).toEqual({ key: 'kyukoHoko' });
    expect(portalScreenOfPath('/portal/Questionnaire')).toEqual({ key: 'questionnaire' });
    expect(portalScreenOfPath('/portal/Cabinet/Folder/3')).toEqual({ key: 'cabinet' });
    expect(portalScreenOfPath('/portal/Profile')).toEqual({ key: 'profile' });
  });

  it('reads the id of a news detail and rejects deeper paths', () => {
    expect(portalScreenOfPath('/portal/News/Detail/123')).toEqual({
      key: 'newsDetail',
      detailId: '123',
    });
    expect(portalScreenOfPath('/portal/News/Detail/')).toBeNull();
    expect(portalScreenOfPath('/portal/News/Detail/1/2')).toBeNull();
    expect(portalScreenOfPath('/portal/Unknown')).toBeNull();
  });
});

describe('matchPortalRoute', () => {
  afterEach(() => vi.unstubAllGlobals());

  const at = (hostname: string, pathname: string) =>
    vi.stubGlobal('location', { hostname, pathname });

  it('routes only the screens the overlay draws', () => {
    at(PORTAL_HOSTNAME, '/portal/Home');
    expect(matchPortalRoute()).toEqual({ page: PAGE.HOME });
    at(PORTAL_HOSTNAME, '/portal/News/Detail/42');
    expect(matchPortalRoute()).toEqual({ page: PAGE.DETAIL, detailId: '42' });
    at(PORTAL_HOSTNAME, '/portal/Profile');
    expect(matchPortalRoute()).toBeNull();
  });

  it('ignores other hosts', () => {
    at('example.com', '/portal/News');
    expect(matchPortalRoute()).toBeNull();
  });
});
