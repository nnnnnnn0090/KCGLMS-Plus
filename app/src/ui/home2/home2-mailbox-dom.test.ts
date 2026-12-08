// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { messagesForLanguage } from '../../domain/i18n/messages';
import { formatInboxSizeLabel, parseMailboxFromDom } from './home2-mailbox-dom';
import { navBtnDisabled, setNativeChecked, textOfId } from './home2-mail-native';

const t = messagesForLanguage('ja');

function readBtn(n: string, disabled = false): string {
  return `<input type="submit" id="MainContent_butRead${n || 'x'}" name="ctl00$MainContent$butRead${n}" value="${n}"${disabled ? ' disabled' : ''}>`;
}

function row(
  n: string,
  subject: string,
  date: string,
  opts: { disabled?: boolean; chk?: boolean } = {},
) {
  const chk = opts.chk ? `<input type="checkbox" id="MainContent_chkDel${n}">` : '';
  return `<tr><td>${chk}${readBtn(n, opts.disabled)}</td><td> ${subject} </td><td>from${n}</td><td>${date}</td><td>${n}00</td></tr>`;
}

function mailbox(rows: string): void {
  document.body.innerHTML = `
    <span id="MainContent_Label2">  me@ex.jp </span>
    <input type="submit" id="MainContent_butNext1" value="次">
    <input type="submit" id="MainContent_butPrev1" value="前" disabled>
    <table id="MainContent_Table1"><caption>一覧 (総数=25)</caption><tbody>
      <tr><td><input type="submit" id="MainContent_butSelAll"></td></tr>
      ${rows}
      <tr><td><input type="submit" id="MainContent_butFirst2"></td></tr>
    </tbody></table>`;
}

describe('parseMailboxFromDom', () => {
  it('returns an empty list with every button off when the table is missing', () => {
    document.body.innerHTML = '<span id="MainContent_Label2">me@ex.jp</span>';
    const snap = parseMailboxFromDom(t);
    expect(snap).toMatchObject({ caption: '', inboxTotal: null, address: 'me@ex.jp', rows: [] });
    expect(Object.values(snap.nav).every(Boolean)).toBe(true);
  });

  it('sorts newest first and numbers rows from the newest', () => {
    mailbox(
      row('23', 'A', '2026/12/01 10:20', { chk: true }) +
        row('24', 'B', '2026/12/03 08:00') +
        row('22', 'C', 'bad date', { disabled: true }) +
        row('', '', '', { disabled: true }),
    );
    const snap = parseMailboxFromDom(t);
    expect(snap.address).toBe('me@ex.jp');
    expect(snap.inboxTotal).toBe(25);
    expect(snap.rows.map((r) => [r.mailNum, r.displayRank])).toEqual([
      ['24', 1],
      ['23', 2],
      ['22', 3],
    ]);
    expect(snap.caption).toBe(t.home2.mailboxCaption(1, 3, 25));
    expect(snap.rows[1]).toMatchObject({
      chkId: 'MainContent_chkDel23',
      checked: false,
      subject: 'A',
    });
    expect(snap.rows[2].readDisabled).toBe(true);
  });

  it('reads which pager buttons can be pressed', () => {
    mailbox(row('1', 'A', '2026/12/01 10:20'));
    const { nav } = parseMailboxFromDom(t);
    expect(nav.next1).toBe(false);
    expect(nav.prev1).toBe(true);
    expect(nav.last1).toBe(true);
  });

  it('keeps the original caption when it has no total', () => {
    mailbox(row('1', 'A', '2026/12/01 10:20'));
    document.querySelector('caption')!.textContent = '一覧';
    const snap = parseMailboxFromDom(t);
    expect(snap.caption).toBe('一覧');
    expect(snap.rows[0].displayRank).toBeNull();
  });
});

describe('formatInboxSizeLabel', () => {
  it('formats bytes, kilobytes and megabytes', () => {
    expect(formatInboxSizeLabel('512', 'ja', t)).toBe(`512 ${t.home2.byteUnit}`);
    expect(formatInboxSizeLabel('1,234', 'ja', t)).toBe('1.21 KB');
    expect(formatInboxSizeLabel('204800', 'ja', t)).toBe('200 KB');
    expect(formatInboxSizeLabel('2048000', 'ja', t)).toBe('1.95 MB');
    expect(formatInboxSizeLabel(' abc ', 'ja', t)).toBe('abc');
  });
});

describe('native helpers', () => {
  it('reads text and button state from the host page', () => {
    document.body.innerHTML =
      '<p id="a">  x \n y </p><input type="submit" id="b" disabled><div id="c"></div>';
    expect(textOfId('a')).toBe('x y');
    expect(textOfId('missing')).toBe('');
    expect(navBtnDisabled('b')).toBe(true);
    expect(navBtnDisabled('c')).toBe(true);
  });

  it('only fires change events when the checkbox actually changes', () => {
    document.body.innerHTML = '<input type="checkbox" id="k">';
    const el = document.getElementById('k') as HTMLInputElement;
    let changes = 0;
    el.addEventListener('change', () => changes++);
    setNativeChecked(el, false);
    setNativeChecked(el, true);
    expect(el.checked).toBe(true);
    expect(changes).toBe(1);
  });
});
