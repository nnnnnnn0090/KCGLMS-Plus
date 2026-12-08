// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messagesForLanguage } from '../../domain/i18n/messages';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const t = messagesForLanguage('ja');
const pager = vi.fn(async (_id: string) => {});

vi.mock('../i18n', () => ({ useI18n: () => ({ language: 'ja', locale: 'ja', t }) }));
vi.mock('../../services/home2/mailhead-async', () => ({
  runMailheadPagerAsync: (id: string) => pager(id),
}));

const HOST = `
<div class="page"><div class="main">
  <input type="submit" id="MainContent_butNext1" value="次">
  <input type="submit" id="MainContent_butDel" value="削除">
  <table id="MainContent_Table1"><caption>(総数=2)</caption><tbody>
    <tr><td><input type="checkbox" id="MainContent_chkDel1"><input type="submit" id="MainContent_butRead1" name="butRead1" value="1"></td>
      <td>件名</td><td>a@ex.jp</td><td>2026/12/01 10:20</td><td>100</td></tr>
  </tbody></table>
</div></div><div id="out"></div>`;

let root: ReturnType<typeof createRoot> | null = null;

beforeEach(async () => {
  document.body.innerHTML = HOST;
  const { Home2WebMailMailboxPage } = await import('./Home2WebMailMailboxPage');
  root = createRoot(document.getElementById('out')!);
  await act(async () => {
    root!.render(<Home2WebMailMailboxPage />);
  });
});

afterEach(() => {
  act(() => root?.unmount());
  pager.mockClear();
});

const q = <T extends Element>(sel: string) => document.querySelector<T>(`#out ${sel}`)!;

describe('Home2WebMailMailboxPage', () => {
  it('lists mail and opens it through the original read button', () => {
    expect(q('.p-home2-gm-subject').textContent).toBe('件名');
    const read = document.getElementById('MainContent_butRead1') as HTMLInputElement;
    const clicked = vi.fn((e: Event) => e.preventDefault());
    read.addEventListener('click', clicked);
    act(() => q<HTMLElement>('.p-home2-gm-row').click());
    expect(clicked).toHaveBeenCalledOnce();
  });

  it('opens mail from the keyboard with Enter or Space', () => {
    const row = q<HTMLElement>('.p-home2-gm-row');
    expect(row.tabIndex).toBe(0);
    const read = document.getElementById('MainContent_butRead1') as HTMLInputElement;
    const clicked = vi.fn((e: Event) => e.preventDefault());
    read.addEventListener('click', clicked);
    for (const key of ['Enter', ' ']) {
      act(() => {
        row.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      });
    }
    act(() => {
      row.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    });
    expect(clicked).toHaveBeenCalledTimes(2);
  });

  it('shows delete controls only in select mode and syncs the checkbox', async () => {
    expect(q('.p-home2-gm-row-chk')).toBeNull();
    await act(async () => q<HTMLButtonElement>('.p-home2-send-tools button:last-child').click());
    const box = q<HTMLInputElement>('.p-home2-gm-row-chk input');
    await act(async () => box.click());
    expect((document.getElementById('MainContent_chkDel1') as HTMLInputElement).checked).toBe(true);
    expect(q('.p-home2-gm-delete')).not.toBeNull();
  });

  it('pages through the list without reloading', async () => {
    const newer = [...document.querySelectorAll<HTMLButtonElement>('#out .p-home2-gm-seg-btn')][1];
    expect(newer.disabled).toBe(false);
    await act(async () => newer.click());
    expect(pager).toHaveBeenCalledWith('MainContent_butNext1');
  });
});
