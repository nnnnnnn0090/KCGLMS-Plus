/** @vitest-environment jsdom */

import { beforeEach, describe, expect, it } from 'vitest';
import { PORTAL_DOM, RUNTIME_CSS_FALLBACK_ID } from '../../contract/dom';
import { SK } from '../../contract/storage-keys';
import { createCustomTheme, customThemeRef } from '../../domain/themes/custom-themes';
import { THEMES } from '../../domain/themes/definitions';
import { installChromeStorageMock } from '../../test-support/chrome-storage-mock';
import { applyHome2EarlyBootCover } from './host';

let stored: Record<string, unknown>;

describe('Home2 early boot cache', () => {
  beforeEach(() => {
    stored = {};
    installChromeStorageMock(stored);
    document.head.replaceChildren();
    document.body.replaceChildren();
    document.documentElement.className = '';
    document.body.className = '';
  });

  it('does not inject a boot cover when the cached overlay setting is false', async () => {
    stored[SK.home2WebMailOverlay] = false;
    stored[SK.theme] = 'green';

    await applyHome2EarlyBootCover();

    expect(document.getElementById(PORTAL_DOM.bootCover)).toBeNull();
  });

  it('applies a cached custom theme to the early boot cover', async () => {
    const customTheme = createCustomTheme('Cached', 'dark', THEMES.dark);
    customTheme.tokens.bg = '#123456';
    stored[SK.home2WebMailOverlay] = true;
    stored[SK.theme] = customThemeRef(customTheme.id);
    stored[SK.customThemes] = { schemaVersion: 1, themes: [customTheme] };

    await applyHome2EarlyBootCover();

    expect(document.getElementById(PORTAL_DOM.bootCover)).not.toBeNull();
    expect(document.getElementById(RUNTIME_CSS_FALLBACK_ID)?.textContent).toContain('#123456');
  });
});
