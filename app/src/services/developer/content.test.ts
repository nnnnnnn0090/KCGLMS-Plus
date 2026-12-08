import { describe, expect, it } from 'vitest';
import {
  developerNoticeContentKey,
  developerSurveyKey,
  normalizeDeveloperSurvey,
  parseDeveloperNoticeJson,
  preferredNoticeLang,
} from './content';

describe('parseDeveloperNoticeJson', () => {
  it('returns null when no language has text', () => {
    expect(parseDeveloperNoticeJson({})).toBeNull();
    expect(parseDeveloperNoticeJson({ title: '  ', message_en: '' })).toBeNull();
  });

  it('uses Japanese as the base and fills other languages from it', () => {
    const notice = parseDeveloperNoticeJson({
      title: 'お知らせ',
      message: '本文',
      title_en: 'Notice',
    })!;
    expect(notice.langOptions).toEqual(['ja', 'en']);
    expect(notice.byLang.ja).toEqual({ title: 'お知らせ', message: '本文' });
    expect(notice.byLang.en).toEqual({ title: 'Notice', message: '本文' });
    expect(notice.byLang.ko).toEqual({ title: 'お知らせ', message: '本文' });
  });

  it('accepts message_ja when message is missing', () => {
    expect(parseDeveloperNoticeJson({ message_ja: '本文' })!.byLang.ja.message).toBe('本文');
  });

  it('fills the Japanese slot from the first other language when Japanese is missing', () => {
    const notice = parseDeveloperNoticeJson({ title_ko: '공지', message_en: 'Body' })!;
    expect(notice.langOptions).toEqual(['ja', 'en', 'ko']);
    expect(notice.byLang.ja).toEqual({ title: '', message: 'Body' });
    expect(notice.byLang.ko).toEqual({ title: '공지', message: 'Body' });
  });
});

describe('developerNoticeContentKey', () => {
  const entry = { title: 'お知らせ', message: '本文' };

  it('is the same for the same content and changes when the content changes', () => {
    expect(developerNoticeContentKey({ ...entry })).toBe(developerNoticeContentKey(entry));
    expect(developerNoticeContentKey({ ...entry, message: '本文。' })).not.toBe(
      developerNoticeContentKey(entry),
    );
    expect(developerNoticeContentKey({ ...entry, title: 'お知らせ2' })).not.toBe(
      developerNoticeContentKey(entry),
    );
  });

  it('is short and does not contain the text', () => {
    const key = developerNoticeContentKey({ title: 'タイトル', message: 'あ'.repeat(5000) });
    expect(key.length).toBeLessThanOrEqual(12);
    expect(key).not.toContain('あ');
  });
});

describe('preferredNoticeLang', () => {
  const notice = (langOptions: string[]) => ({
    byLang: {} as never,
    langOptions: langOptions as never,
  });

  it('keeps the preferred language when it is offered', () => {
    expect(preferredNoticeLang('ko', notice(['ja', 'ko']))).toBe('ko');
  });

  it('falls back to Japanese, then English, then the first option', () => {
    expect(preferredNoticeLang('ko', notice(['en', 'ja']))).toBe('ja');
    expect(preferredNoticeLang('ko', notice(['vi', 'en']))).toBe('en');
    expect(preferredNoticeLang('ko', notice(['vi', 'th']))).toBe('vi');
  });

  it('uses the preferred language when there is no notice', () => {
    expect(preferredNoticeLang('en', null)).toBe('en');
  });
});

describe('normalizeDeveloperSurvey', () => {
  const base = {
    enabled: true,
    id: 's1',
    revision: '2',
    title: 'アンケート',
    title_en: 'Survey',
    questions: [
      { id: 'q1', type: 'singleChoice', label: '好きな色', options: [{ id: 'r', label: '赤' }] },
      { id: 'q2', type: 'textarea', label: 'ご意見', required: true },
      { id: 'q3', type: 'multiChoice', label: '選択肢なし', options: [] },
      { id: 'q4', type: 'unknown', label: '不明' },
      { id: '', type: 'text', label: 'ID なし' },
    ],
  };

  it('keeps only usable questions and applies defaults', () => {
    const survey = normalizeDeveloperSurvey(base, 'ja')!;
    expect(survey.title).toBe('アンケート');
    expect(survey.questions.map((q) => q.id)).toEqual(['q1', 'q2']);
    expect(survey.questions[0]).toMatchObject({ required: false, maxLength: 160 });
    expect(survey.questions[1]).toMatchObject({ required: true, maxLength: 1000 });
    expect(developerSurveyKey(survey)).toBe('s1:2');
  });

  it('uses the localized title when present', () => {
    expect(normalizeDeveloperSurvey(base, 'en')!.title).toBe('Survey');
  });

  it('returns null when disabled or incomplete', () => {
    expect(normalizeDeveloperSurvey({ ...base, enabled: false }, 'ja')).toBeNull();
    expect(normalizeDeveloperSurvey({ ...base, revision: '' }, 'ja')).toBeNull();
    expect(
      normalizeDeveloperSurvey({ ...base, questions: [{ id: 'x', type: 'bad' }] }, 'ja'),
    ).toBeNull();
    expect(normalizeDeveloperSurvey(null, 'ja')).toBeNull();
  });
});
