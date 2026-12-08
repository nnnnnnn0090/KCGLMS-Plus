/** @vitest-environment jsdom */

import { beforeEach, describe, expect, it } from 'vitest';
import { readCplanSnapshot } from './read-snapshot';

function page(path: string, html: string, lang = '') {
  history.replaceState(null, '', path);
  document.documentElement.lang = lang;
  document.body.innerHTML = html;
}

beforeEach(() => page('/', ''));

describe('readCplanSnapshot', () => {
  it('returns null outside the handled pages', () => {
    page('/cplan/other.aspx', '<p>x</p>');
    expect(readCplanSnapshot()).toBeNull();
  });

  it('reads the main menu links, the header and the language', () => {
    page(
      '/cplan/MainMenu.aspx',
      `<span id="hdrMenu_lblUserName"> 学生 太郎 </span>
       <span id="hdrMenu_lblTitle">メニュー</span>
       <span id="lblInfo"><b>お知らせ</b></span>
       <ul class="menu"><li><a href="/a">時間割</a></li><li><a>押せない</a></li></ul>`,
    );
    const snap = readCplanSnapshot();
    expect(snap).toMatchObject({
      route: 'main',
      culture: 'ja',
      userName: '学生 太郎',
      title: 'メニュー',
      announcementHtml: '<b>お知らせ</b>',
    });
    expect(snap?.links.map((l) => l.label)).toEqual(['時間割']);
  });

  it('gives up on a main page with no menu', () => {
    page('/cplan/MainMenuV2.aspx', '<p>loading</p>');
    expect(readCplanSnapshot()).toBeNull();
  });

  it('reads English menu labels as English', () => {
    page('/cplan/MainMenu.aspx', '<ul class="menu"><li><a href="/a">Timetable</a></li></ul>');
    expect(readCplanSnapshot()?.culture).toBe('en');
  });

  it('reads category links with their descriptions', () => {
    page(
      '/cplan/CategoryV2.aspx',
      `<div id="menuTop">
         <dl><dt class="parentRepeater"><a href="/x"> 就職 </a></dt><dd><span>説明</span></dd></dl>
         <dl><dt class="parentRepeater"><a></a></dt></dl>
       </div>`,
      'en-US',
    );
    const snap = readCplanSnapshot();
    expect(snap?.route).toBe('category');
    expect(snap?.links.map(({ label, description }) => ({ label, description }))).toEqual([
      { label: '就職', description: '説明' },
    ]);
    expect(snap?.culture).toBe('ja');
  });

  it('uses the culture in the address before the page language', () => {
    page('/cplan/LoginForm.aspx?culture=EN', '<form>ログイン</form>', 'ja');
    expect(readCplanSnapshot()).toMatchObject({ route: 'login', culture: 'en' });
  });

  it('falls back to the login page text', () => {
    page('/cplan/LoginForm.aspx', '<form><label for="txtUserID">User ID</label></form>');
    expect(readCplanSnapshot()?.culture).toBe('en');
    page('/cplan/LoginForm.aspx', '<form><label for="txtUserID">ユーザーID</label></form>');
    expect(readCplanSnapshot()?.culture).toBe('ja');
  });

  it('reads the attendance form, without duplicate or empty courses', () => {
    page(
      '/cplan/WSK_GakuseiShukketsuShinsei.aspx',
      `<span id="ucMainHeader_hdrMenuV2_lblTitle">Attendance</span>
       <select id="ddlRishuKogiList">
         <option value="">-</option>
         <option value="c1" selected> Course 1 </option>
         <option value="c1">Course 1</option>
         <option value="c2">Course 2</option>
       </select>
       <span id="lblKaikoYMD">2026/12/08</span>
       <span id="lblJigenNm">2</span>
       <span id="ucMainHeader_lblErrorMessage">Wrong</span>
       <span id="lblPasswordErrmessge">Wrong</span>
       <input id="txtOnetimePass" maxlength="4" value="12">
       <input id="btnUpdate" type="submit" value="Send">`,
    );
    const snap = readCplanSnapshot();
    expect(snap?.culture).toBe('en');
    expect(snap?.attendance).toMatchObject({
      courses: [
        { value: 'c1', label: 'Course 1' },
        { value: 'c2', label: 'Course 2' },
      ],
      selectedCourse: 'c1',
      date: '2026/12/08',
      period: '2',
      error: 'Wrong',
      passwordValue: '12',
      passwordMaxLength: 4,
      canSubmit: true,
    });
  });

  it('gives up on an attendance page without the course list', () => {
    page('/cplan/WSK_GakuseiShukketsuShinsei.aspx', '<p>x</p>');
    expect(readCplanSnapshot()).toBeNull();
  });
});
