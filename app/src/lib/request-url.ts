/** `fetch` に渡されたもの（文字列・URL・Request）から、リクエストの URL を取り出す。 */

/** 取り出せないものなら空文字 */
export function fetchInputUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return input instanceof Request ? input.url : '';
}
