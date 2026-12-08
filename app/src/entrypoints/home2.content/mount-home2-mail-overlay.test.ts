/** @vitest-environment jsdom */

import { beforeEach, describe, expect, it } from 'vitest';
import { PORTAL_DOM, RUNTIME_CSS_FALLBACK_ID } from '../../contract/dom';
import { SK } from '../../contract/storage-keys';
import { installChromeStorageMock } from '../../test-support/chrome-storage-mock';
import { mountHome2MailOverlay } from './mount-home2-mail-overlay';

let stored: Record<string, unknown>;

describe('mountHome2MailOverlay', () => {
  beforeEach(() => {
    stored = {};
    installChromeStorageMock(stored);
    document.head.replaceChildren();
    document.body.replaceChildren();
    document.documentElement.className = '';
    document.body.className = '';
  });

  it('does not inject host CSS or a React overlay when the cached setting is false', async () => {
    stored[SK.home2WebMailOverlay] = false;

    await mountHome2MailOverlay({ kind: 'home2-mail', layout: 'full' });

    expect(document.getElementById(PORTAL_DOM.overlayRoot)).toBeNull();
    expect(document.getElementById(PORTAL_DOM.home2HostTweak)).toBeNull();
    expect(document.getElementById(RUNTIME_CSS_FALLBACK_ID)).toBeNull();
    expect(document.documentElement.classList.contains('kcg-portal-surface')).toBe(false);
  });
});
