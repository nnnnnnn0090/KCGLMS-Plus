import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOME2_ORIGIN } from '../../contract/origins';
import { isCplanTargetPage, isHome2MailRoute, matchHome2MailRoute } from './router';

function at(url: string) {
  vi.stubGlobal('location', new URL(url));
}

afterEach(() => vi.unstubAllGlobals());

describe('matchHome2MailRoute', () => {
  it.each([
    ['/mail', 'full'],
    ['/mail/default.aspx', 'full'],
    ['/Mail/MailHead.aspx', 'mailHead'],
    ['/mail/readmail.aspx/', 'readMail'],
    ['/mail/sendmail.aspx', 'sendMail'],
    ['/mail/address.aspx', 'headerOnly'],
  ])('%s is %s', (path, layout) => {
    at(`${HOME2_ORIGIN}${path}`);
    const route = matchHome2MailRoute();
    expect(route).toEqual({ kind: 'home2-mail', layout });
    expect(isHome2MailRoute(route)).toBe(true);
  });

  it('ignores other paths and other hosts', () => {
    at(`${HOME2_ORIGIN}/mailbox`);
    expect(matchHome2MailRoute()).toBeNull();
    at('https://example.com/mail');
    expect(matchHome2MailRoute()).toBeNull();
    expect(isHome2MailRoute({ kind: 'other' })).toBe(false);
  });
});

describe('isCplanTargetPage', () => {
  it('matches the handled page names in any case', () => {
    expect(isCplanTargetPage('/cplan/MainMenuV2.aspx')).toBe(true);
    expect(isCplanTargetPage('/cplan/WSK_GakuseiShukketsuShinsei.aspx')).toBe(true);
    expect(isCplanTargetPage('/cplan/other.aspx')).toBe(false);
  });
});
