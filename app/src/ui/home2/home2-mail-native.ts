/**
 * Home2 の Web メールの各画面で使う、元のページ（WebForms）の DOM を読み書きする道具。
 * 画面は React で描き直しているが、送信や画面の移動は元のページのボタンを押して行う。
 */

/** 連続する空白を 1 つにまとめ、前後の空白を除く */
export function collapseWhitespace(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

/** id の要素の文字列を空白を整えて返す。要素がなければ空文字 */
export function textOfId(id: string): string {
  const text = document.getElementById(id)?.textContent;
  return text == null ? '' : collapseWhitespace(text);
}

/** 元のページの id の要素 */
export function getNative<T extends HTMLElement>(id: string): T | null {
  const el = document.getElementById(id);
  return el instanceof HTMLElement ? (el as T) : null;
}

/** 元ページのボタンが無い、または押せないとき true */
export function navBtnDisabled(id: string): boolean {
  const el = document.getElementById(id);
  return !(el instanceof HTMLInputElement) || el.disabled;
}

/** 元のページのボタンを押す */
export function nativeSubmitClick(id: string): void {
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement) el.click();
}

function dispatchInputAndChange(el: HTMLElement): void {
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/** 元のページの入力欄に値を入れ、入力したときと同じイベントを出す */
export function setNativeInputValue(el: HTMLInputElement, value: string): void {
  const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
  proto?.set?.call(el, value);
  dispatchInputAndChange(el);
}

/** 元のページの複数行の入力欄に値を入れ、入力したときと同じイベントを出す */
export function setNativeTextareaValue(el: HTMLTextAreaElement, value: string): void {
  const proto = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value');
  proto?.set?.call(el, value);
  dispatchInputAndChange(el);
}

/** チェック状態が変わるときだけ書き換えて通知する */
export function setNativeChecked(el: HTMLInputElement, checked: boolean): void {
  if (el.checked === checked) return;
  el.checked = checked;
  dispatchInputAndChange(el);
}

/** id のチェックボックスを書き換え、状態が同じでも通知する */
export function setNativeCheckboxById(id: string, checked: boolean): void {
  const el = document.getElementById(id);
  if (!(el instanceof HTMLInputElement)) return;
  el.checked = checked;
  dispatchInputAndChange(el);
}
