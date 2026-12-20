// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { PORTAL_DOM } from '../../contract/dom';
import { findPortalAttachmentLink } from './NewsAttachments';

describe('findPortalAttachmentLink', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('finds the page link by file name, ignoring extra spaces and the overlay', () => {
    document.body.innerHTML = `
      <div id="${PORTAL_DOM.overlayRoot}">
        <div class="attachments"><ul class="fileList"><li><a id="in-overlay">資料 1.pdf</a></li></ul></div>
      </div>
      <div class="attachments"><ul class="fileList"><li><a id="host">資料
        1.pdf</a></li></ul></div>`;
    expect(findPortalAttachmentLink(' 資料 1.pdf ')?.id).toBe('host');
    expect(findPortalAttachmentLink('ない.pdf')).toBeNull();
    expect(findPortalAttachmentLink('  ')).toBeNull();
  });
});
