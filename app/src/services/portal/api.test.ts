/** @vitest-environment jsdom */

import { afterEach, describe, expect, it } from 'vitest';
import {
  parseCalendarRequest,
  portalCanAccessNewsReply,
  portalLastLoginCollapsed,
  portalLastLoginRaw,
  portalUKbn,
  urls,
} from './api';

const api = `${location.origin}/portal/api`;

afterEach(() => {
  document.body.innerHTML = '';
});

describe('urls', () => {
  it('builds the calendar URLs, including the new ones', () => {
    const p = { uKbn: '1', start: '2026-12-01', end: '2027-01-01' };
    const q = '?uKbn=1&start=2026-12-01&end=2027-01-01';
    expect(urls.kogiCalendar(p)).toBe(`${api}/KogiCalendar/${q}`);
    expect(urls.hoshuCalendar(p)).toBe(`${api}/HoshuCalendar/${q}`);
    expect(urls.campusCalendar(p)).toBe(`${api}/CampusCalendar/${q}`);
    expect(urls.teikishikenCalendar(p)).toBe(`${api}/TeikishikenCalendar/${q}`);
    expect(urls.holidayCalendar(p)).toBe(`${api}/HolidayCalendar/${q}`);
    expect(urls.sonotaCalendar(p)).toBe(`${api}/SonotaCalendar/${q}`);
  });

  it('adds the last login to the home and list URLs only when the page has it', () => {
    expect(urls.newsTopCountHome()).toBe(`${api}/NewsTopCountHome/`);
    document.body.innerHTML = '<div id="lastLoginDt"> 2026/12/20 09:00:00 </div>';
    const ll = '?lastLogin=2026%2F12%2F20+09%3A00%3A00';
    expect(urls.newsImportantHome()).toBe(`${api}/NewsImportantHome/${ll}`);
    expect(urls.newsTopCountHome()).toBe(`${api}/NewsTopCountHome/${ll}`);
    expect(urls.newsHomeReplies()).toBe(`${api}/NewsHomeReplies/${ll}`);
    expect(urls.newsTopCountReplyable()).toBe(`${api}/NewsTopCountReplyable/${ll}`);
    expect(urls.deliveredMonth(6, 'all')).toBe(`${api}/DeliveredNews/Month/6/all${ll}`);
    expect(urls.deliveredMonth(12, 'notice', '')).toBe(`${api}/DeliveredNews/Month/12/notice`);
  });

  it('builds the news action and download URLs', () => {
    const dn = `${api}/DeliveredNews`;
    expect(urls.favouriteNews()).toBe(`${dn}/GetFavourites`);
    expect(urls.addFavouriteNews()).toBe(`${dn}/AddFavourite`);
    expect(urls.deleteFavouriteNews()).toBe(`${dn}/DeleteFavourite`);
    expect(urls.searchNewsByDate()).toBe(`${dn}/Search`);
    expect(urls.searchNewsByKeyword()).toBe(`${dn}/SearchAll`);
    expect(urls.updateAllReadNews()).toBe(`${dn}/UpdateAllReadNews`);
    expect(urls.sendNewsReply()).toBe(`${dn}/SendMessageNewsDetail`);
    expect(urls.readNewsReply()).toBe(`${dn}/UpdateReplyReadFlg`);
    expect(urls.deleteNewsReply()).toBe(`${dn}/UpdateReplyDeleteFlg`);
    expect(urls.unreadNewsReply()).toBe(`${dn}/UnreadNewsReplyDetail`);
    expect(urls.deliveredDetail(25065)).toBe(`${dn}/25065/`);
    expect(urls.fileDownload()).toBe(`${api}/FileDownload/`);
    expect(urls.fileDownloadById('a/b')).toBe(`${api}/FileDownload/a%2Fb`);
    expect(urls.replyAttachmentDownload()).toBe(`${api}/ReplyAttachmentDownload`);
    expect(urls.replyFileDownloadById('x')).toBe(`${api}/ReplyFileDownloads/x`);
  });

  it('builds the other page URLs', () => {
    expect(urls.kyukoInfo(2026)).toBe(`${api}/KyukoInfo?nendo=2026`);
    expect(urls.hokoInfo('2026')).toBe(`${api}/HokoInfo?nendo=2026`);
    expect(urls.kyoshitsuChange(2026)).toBe(`${api}/KyoshitsuChangeInfo?nendo=2026`);
    expect(urls.questionnaireInfo()).toBe(`${api}/questionnaireInfo`);
    expect(urls.userHtmlLink()).toBe(`${api}/UserHtmlLink/`);
    expect(urls.userHtmlLinkMe()).toBe(`${api}/UserHtmlLink/Me/`);
    expect(urls.updateUserHtmlLink()).toBe(`${api}/UserProfile/UpUserLink/`);
  });
});

describe('page helpers', () => {
  it('reads the last login, raw and collapsed', () => {
    expect(portalLastLoginRaw()).toBe('');
    document.body.innerHTML = '<div id="lastLoginDt">\n 2026/12/20   09:00:00 \n</div>';
    expect(portalLastLoginRaw()).toBe('2026/12/20   09:00:00');
    expect(portalLastLoginCollapsed()).toBe('2026/12/20 09:00:00');
  });

  it('tells whether the user can reply to notices', () => {
    expect(portalCanAccessNewsReply()).toBe(false);
    document.body.innerHTML = '<input id="canAccessNewsReply" value="1">';
    expect(portalCanAccessNewsReply()).toBe(true);
    document.body.innerHTML = '<input id="canAccessNewsReply" value="0"><a id="viewreply"></a>';
    expect(portalCanAccessNewsReply()).toBe(false);
    document.body.innerHTML = '<a id="viewreply"></a>';
    expect(portalCanAccessNewsReply()).toBe(true);
  });

  it('reads the user kind from text or an input, defaulting to students', () => {
    expect(portalUKbn()).toBe('1');
    document.body.innerHTML = '<div id="uKbn"> 2 </div>';
    expect(portalUKbn()).toBe('2');
    document.body.innerHTML = '<input id="uKbn" value="3">';
    expect(portalUKbn()).toBe('3');
    document.body.innerHTML = '<div id="uKbn">x</div>';
    expect(portalUKbn()).toBe('1');
  });

  it('reads calendar request parameters', () => {
    expect(parseCalendarRequest('/portal/api/HolidayCalendar/?uKbn=2&start=a&end=b')).toEqual({
      uKbn: '2',
      start: 'a',
      end: 'b',
    });
    expect(parseCalendarRequest('https://x.example/?start=a&end=b')).toEqual({
      uKbn: '1',
      start: 'a',
      end: 'b',
    });
    expect(parseCalendarRequest('/x?start=a')).toBeNull();
  });
});
