import { expect, test } from '@playwright/test';
import { existsSync } from 'node:fs';
import path from 'node:path';

test('protects portal controls from drag selection while keeping content copyable', async ({
  page,
  browserName,
}) => {
  const build = browserName === 'firefox' ? 'firefox-mv3' : 'chrome-mv3';
  const css = path.resolve('.output', build, 'content-scripts/portal.css');
  test.skip(!existsSync(css), 'Build the extension before testing the portal styles');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setContent(`
    <div id="portal-overlay">
      <header class="p-header"><span>KCGLMS+</span><input value="Example"></header>
      <main class="p-main">
        <div class="p-main-head"><h1>ホーム</h1><span>前回ログイン</span></div>
        <button class="p-panel-head"><span>アップデートのお知らせ</span></button>
        <div class="p-cal-toolbar"><span>今週の授業</span></div>
        <div class="p-kino-message"><span>Announcement</span></div>
      </main>
    </div>
  `);
  await page.addStyleTag({ path: css });

  const selected = () => page.evaluate(() => window.getSelection()?.toString());
  await page.getByText('KCGLMS+').dragTo(page.getByText('今週の授業'));
  expect(await selected()).toBe('');
  await page.getByText('ホーム').dragTo(page.getByText('アップデートのお知らせ'));
  expect(await selected()).toBe('');

  await page.getByText('Announcement').dblclick();
  expect(await selected()).toBe('Announcement');
  const input = page.getByRole('textbox');
  await input.dblclick({ position: { x: 15, y: 10 } });
  const range = await input.evaluate((el: HTMLInputElement) => [
    el.selectionStart,
    el.selectionEnd,
  ]);
  expect(range).toEqual([0, 'Example'.length]);
});
