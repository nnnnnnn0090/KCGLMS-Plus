// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { looksLikeHtml, sanitizeRichTextHtml } from './dom';

describe('sanitizeRichTextHtml', () => {
  it('keeps editor formatting but drops scripts, styles and unknown classes', () => {
    const out = sanitizeRichTextHtml(
      '<p class="ql-align-center other" style="color:red">見出し<script>alert(1)</script></p>' +
        '<h2>H</h2><u>u</u><s>s</s><blockquote>q</blockquote>' +
        '<a href="https://example.com" onclick="x()">link</a><img src="x" onerror="y()">',
    );
    expect(out).toContain('<p class="ql-align-center">見出し</p>');
    expect(out).toContain('<h2>H</h2><u>u</u><s>s</s><blockquote>q</blockquote>');
    expect(out).toContain(
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer">link</a>',
    );
    expect(out).not.toMatch(/script|style=|onclick|onerror|<img/);
  });

  it('removes javascript links', () => {
    expect(sanitizeRichTextHtml('<a href="javascript:alert(1)">x</a>')).not.toContain('javascript');
  });
});

describe('looksLikeHtml', () => {
  it('tells HTML from plain text', () => {
    expect(looksLikeHtml('a<br>b')).toBe(true);
    expect(looksLikeHtml('<p class="x">a</p>')).toBe(true);
    expect(looksLikeHtml('1 < 2 and 3 > 2')).toBe(false);
    expect(looksLikeHtml('本文\n2行目')).toBe(false);
  });
});
