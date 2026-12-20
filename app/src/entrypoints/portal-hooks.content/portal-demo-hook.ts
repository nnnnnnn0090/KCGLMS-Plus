/**
 * 開発用ビルドの「デモデータを使う」がオンのときだけ入れる、架空のポータルの API（{@link PortalDemoApi}）。
 *
 * どちらも、デモで扱う API なら本物へは送らず、架空の結果を本物と同じ形のレスポンスとして返す。
 * のぞくフック（fetch・XHR）はこの上に重なるので、そこから先はふだんと同じ経路で流れる。
 *
 * - `fetch`（オーバーレイからの頼みも含む）: `Response` を返す
 * - XHR（ポータル自身の画面）: `status`・`response(Text)`・ヘッダーを与え、`readystatechange`・`load`・`loadend` を起こす
 *
 * API でなく HTML に書かれた利用者ごとの値（名前・利用者 ID・返信を使えるか・お知らせの配信元の選択肢）は、
 * 読み込みながら書き換える。
 * 拡張の画面もオリジナルの画面（拡張をオフにしたとき）も、同じ値を同じ経路で受け取る。
 *
 * 状態（スター・既読・返信）はタブの sessionStorage に置くので、ページを移っても保たれる。
 */

import { PORTAL_DEV_BUILD } from '../../contract/distribution-build';
import { PORTAL_DOM, PORTAL_HOST_DOM } from '../../contract/dom';
import { resolvePortalBridgeUrl } from '../../contract/api-paths';
import { fetchInputUrl } from '../../lib/request-url';
import {
  PortalDemoApi,
  type DemoFormFields,
  type DemoRequestBody,
} from '../../domain/extension/portal-demo/api';
import { DEMO_PAGE_FIELDS } from '../../domain/extension/portal-demo/page-fields';

/** オーバーレイの中の要素は書き換えない */
const OVERLAY_SELECTOR = `#${PORTAL_DOM.overlayRoot}`;

const STATE_KEY = 'kcglmsPlusDemoState';

/** 架空の API が返す状態の、レスポンスの `statusText` */
const STATUS_TEXT: Readonly<Record<number, string>> = { 200: 'OK', 400: 'Bad Request' };

function absoluteUrl(raw: string): string {
  try {
    return new URL(raw, location.href).href;
  } catch {
    return '';
  }
}

/** 架空の API が答える URL か（ブリッジが取りに行ってよい URL と同じ範囲） */
function isPortalApi(abs: string): boolean {
  return resolvePortalBridgeUrl(abs) !== null;
}

function formFields(form: FormData): DemoFormFields {
  return {
    text: (name) => {
      const v = form.get(name);
      return typeof v === 'string' ? v : '';
    },
    files: (name) =>
      form
        .getAll(name)
        .filter((v): v is File => v instanceof File)
        .map((f) => f.name),
  };
}

function requestBody(body: BodyInit | null | undefined): DemoRequestBody {
  if (body instanceof FormData) return { form: formFields(body) };
  if (typeof body === 'string' && body) {
    try {
      const parsed: unknown = JSON.parse(body);
      if (parsed && typeof parsed === 'object') return { json: parsed as Record<string, unknown> };
    } catch {
      /* JSON でなければ中身なしとして扱う */
    }
  }
  return {};
}

const JSON_HEADERS = 'content-type: application/json; charset=utf-8\r\n';

type DemoXhr = XMLHttpRequest & { _demoMethod?: string; _demoUrl?: string };

/** 送らなかった XHR に、届いたレスポンスと同じ見え方の値を与える */
function settleXhr(xhr: XMLHttpRequest, abs: string, status: number, json: unknown): void {
  const text = JSON.stringify(json);
  const body = xhr.responseType === 'json' ? json : xhr.responseType ? null : text;
  const define = (name: string, value: unknown) =>
    Object.defineProperty(xhr, name, { configurable: true, get: () => value });
  define('readyState', XMLHttpRequest.DONE);
  define('status', status);
  define('statusText', STATUS_TEXT[status] ?? '');
  define('responseURL', abs);
  define('response', body);
  if (!xhr.responseType || xhr.responseType === 'text') define('responseText', text);
  Object.defineProperty(xhr, 'getAllResponseHeaders', {
    configurable: true,
    value: () => JSON_HEADERS,
  });
  Object.defineProperty(xhr, 'getResponseHeader', {
    configurable: true,
    value: (name: string) =>
      name.toLowerCase() === 'content-type' ? 'application/json; charset=utf-8' : null,
  });
  const size = text.length;
  xhr.dispatchEvent(new Event('readystatechange'));
  for (const type of ['load', 'loadend']) {
    xhr.dispatchEvent(
      new ProgressEvent(type, { lengthComputable: true, loaded: size, total: size }),
    );
  }
}

function installDemoXhr(api: PortalDemoApi): void {
  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method: string, url: string | URL) {
    const self = this as DemoXhr;
    self._demoMethod = String(method).toUpperCase();
    self._demoUrl = absoluteUrl(String(url));
    return origOpen.apply(this, arguments as unknown as Parameters<typeof origOpen>);
  };

  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (body?: Document | XMLHttpRequestBodyInit | null) {
    const self = this as DemoXhr;
    const abs = self._demoUrl ?? '';
    const res = isPortalApi(abs)
      ? api.respond(
          self._demoMethod ?? 'GET',
          abs,
          requestBody(body instanceof Document ? null : body),
        )
      : null;
    if (!res) return origSend.apply(this, arguments as unknown as Parameters<typeof origSend>);
    // 本物の通信と同じく、send から戻ったあとで届いたことにする
    setTimeout(() => settleXhr(this, abs, res.status, res.json), 0);
  };
}

function senderOption(sender: string, index: number): HTMLLIElement {
  const id = `nhb-demo-${String(index + 1).padStart(3, '0')}`;
  const input = Object.assign(document.createElement('input'), {
    type: 'checkbox',
    value: sender,
    name: 'sender',
    id,
  });
  const label = Object.assign(document.createElement('label'), {
    htmlFor: id,
    className: 'Check',
    textContent: sender,
  });
  const li = document.createElement('li');
  li.append(input, label);
  return li;
}

/**
 * お知らせ一覧の「配信元で選択」の選択肢を、架空のお知らせの配信元にそろえる。
 * 読み込みの途中で本物の行が足されても、呼ばれるたびに取り除く。
 */
function rewriteSenderOptions(root: ParentNode): void {
  const list = root
    .querySelector(`${PORTAL_HOST_DOM.newsFilterList} input[name="sender"]`)
    ?.closest('ul');
  if (!list || list.closest(OVERLAY_SELECTOR)) return;
  const wanted: readonly string[] = DEMO_PAGE_FIELDS.newsSenders;
  const inputs = () => [...list.querySelectorAll<HTMLInputElement>('input[name="sender"]')];
  for (const input of inputs()) {
    if (!wanted.includes(input.value)) input.closest('li')?.remove();
  }
  const present = new Set(inputs().map((input) => input.value));
  wanted.forEach((sender, i) => {
    if (!present.has(sender)) list.append(senderOption(sender, i));
  });
}

/** HTML の利用者ごとの値を、デモの値に書き換える（何度呼んでも同じ） */
function rewritePageFields(root: ParentNode): void {
  for (const a of root.querySelectorAll<HTMLAnchorElement>(PORTAL_HOST_DOM.profileLink)) {
    if (a.closest(OVERLAY_SELECTOR)) continue;
    if (a.textContent !== DEMO_PAGE_FIELDS.profileName)
      a.textContent = DEMO_PAGE_FIELDS.profileName;
  }
  const user = root.querySelector(`#${PORTAL_HOST_DOM.userIdId}`);
  if (user && !user.closest(OVERLAY_SELECTOR) && user.textContent !== DEMO_PAGE_FIELDS.userId) {
    user.textContent = DEMO_PAGE_FIELDS.userId;
  }
  const reply = root.querySelector(`#${PORTAL_HOST_DOM.canAccessNewsReplyId}`);
  if (reply instanceof HTMLInputElement && reply.value !== DEMO_PAGE_FIELDS.canAccessNewsReply) {
    reply.value = DEMO_PAGE_FIELDS.canAccessNewsReply;
  }
  rewriteSenderOptions(root);
}

/**
 * 読み込みの途中から見張り、要素が現れたらすぐ書き換える（本名を一度も描かないため）。
 * 読み込みが終わったら見張りをやめる。
 */
function installPageFieldRewrite(): void {
  const observer = new MutationObserver(() => rewritePageFields(document));
  observer.observe(document.documentElement, { childList: true, subtree: true });
  rewritePageFields(document);
  const stop = () => {
    rewritePageFields(document);
    observer.disconnect();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', stop, { once: true });
  } else {
    stop();
  }
}

/**
 * 架空の API を入れる。ほかのフックより先に呼ぶ。
 * 配布用ビルドでは中身ごと消えるよう、ビルドの種類を自分でも確かめる。
 */
export function installDemoPortalApi(): void {
  if (!PORTAL_DEV_BUILD) return;
  const api = new PortalDemoApi({
    load: () => window.sessionStorage.getItem(STATE_KEY),
    save: (value) => window.sessionStorage.setItem(STATE_KEY, value),
  });

  installDemoXhr(api);
  installPageFieldRewrite();

  const origFetch = window.fetch;
  window.fetch = function (input, init) {
    const abs = absoluteUrl(fetchInputUrl(input));
    if (isPortalApi(abs)) {
      const method = String(
        init?.method ?? (input instanceof Request ? input.method : 'GET'),
      ).toUpperCase();
      const res = api.respond(method, abs, requestBody(init?.body));
      if (res) {
        return Promise.resolve(
          new Response(JSON.stringify(res.json), {
            status: res.status,
            statusText: STATUS_TEXT[res.status] ?? '',
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
          }),
        );
      }
    }
    return origFetch.apply(this, [input, init] as Parameters<typeof fetch>);
  };
}
