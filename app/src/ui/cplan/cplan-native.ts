/**
 * Cplan の元のページ（ASP.NET Web Forms）を操作する。オーバーレイのボタンから、
 * 元のリンクやフォームを押したのと同じ動きをさせる。
 */

import type { CplanLink } from '../../domain/cplan/types';

/** 元のリンクを開く。__doPostBack のリンクはフォーム送信で、普通のリンクは遷移で再現する */
export function activateNativeLink(link: CplanLink): void {
  const rawHref = link.element.getAttribute('href') ?? '';
  const rawOnClick = link.element.getAttribute('onclick') ?? '';
  const script = `${rawHref}\n${rawOnClick}`;
  const postBack =
    script.match(/__doPostBack\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\s*\)/i) ??
    script.match(/WebForm_PostBackOptions\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]/i);

  if (postBack) {
    submitAspNetPostBack(link.element, postBack[1], postBack[2]);
    return;
  }

  if (rawHref && rawHref !== '#' && !rawHref.toLowerCase().startsWith('javascript:')) {
    location.assign(link.element.href);
    return;
  }

  link.element.click();
}

/** ASP.NET のポストバック（`__doPostBack` と同じこと）を元のページのフォームで送る */
export function submitAspNetPostBack(
  element: HTMLElement,
  eventTarget: string,
  eventArgument: string,
): void {
  const form = element.closest('form') ?? document.querySelector<HTMLFormElement>('form');
  if (!form) return;

  const setHiddenValue = (name: string, value: string) => {
    let input: HTMLInputElement | null = null;
    const existing = form.elements.namedItem(name);
    if (existing instanceof HTMLInputElement) {
      input = existing;
    }
    if (!(input instanceof HTMLInputElement)) {
      input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      form.appendChild(input);
    }
    input.value = value;
  };

  setHiddenValue('__EVENTTARGET', eventTarget);
  setHiddenValue('__EVENTARGUMENT', eventArgument);
  HTMLFormElement.prototype.submit.call(form);
}
