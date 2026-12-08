// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { formatMessageBody } from './dom';

function render(raw: string): HTMLDivElement {
  const div = document.createElement('div');
  div.innerHTML = formatMessageBody(raw);
  return div;
}

describe('formatMessageBody', () => {
  it('keeps & in link targets as is', () => {
    const div = render('see https://example.com/a?x=1&y=2 now');
    const link = div.querySelector('a');
    expect(link?.getAttribute('href')).toBe('https://example.com/a?x=1&y=2');
    expect(link?.textContent).toBe('https://example.com/a?x=1&y=2');
    expect(div.textContent).toBe('see https://example.com/a?x=1&y=2 now');
  });

  it('does not pull escaped angle brackets into the link', () => {
    const div = render('<https://example.com/path>');
    expect(div.querySelector('a')?.getAttribute('href')).toBe('https://example.com/path');
    expect(div.textContent).toBe('<https://example.com/path>');
  });

  it('turns line breaks into <br> and escapes other markup', () => {
    const div = render('1行目<b>太字ではない</b>\r\n2行目 http://example.com/x\n3行目');
    expect(div.querySelector('b')).toBeNull();
    expect(div.querySelectorAll('br')).toHaveLength(2);
    expect(div.querySelectorAll('a')).toHaveLength(1);
    expect(div.querySelector('a')?.getAttribute('target')).toBe('_blank');
    expect(div.querySelector('a')?.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('links every URL and leaves text without URLs alone', () => {
    expect(
      render('a https://a.example/1 b https://b.example/2?q="x"').querySelectorAll('a'),
    ).toHaveLength(2);
    expect(formatMessageBody('リンクなし & <記号>')).toBe('リンクなし &amp; &lt;記号&gt;');
    expect(formatMessageBody('')).toBe('');
  });
});
