/**
 * Home2 の Web メールの受信一覧（`mailhead.aspx`）で、ページ送りを `fetch` で行い、
 * 画面を読み込み直さずに一覧を差し替える。
 */

const FORM_ID = 'ctl01';

function getMailheadForm(): HTMLFormElement | null {
  const el = document.getElementById(FORM_ID);
  return el instanceof HTMLFormElement ? el : null;
}

const BUTTON_INPUT_TYPES = new Set(['submit', 'button', 'reset', 'image']);

/** input 要素が送る値。送らないものは空配列 */
function inputValues(input: HTMLInputElement, submitter: HTMLInputElement): string[] {
  const { type } = input;
  // ボタンは押されたものだけを送る（ASP.NET がどのボタンかを判別するため）
  if (BUTTON_INPUT_TYPES.has(type)) return input === submitter ? [input.value] : [];
  if (type === 'checkbox' || type === 'radio') return input.checked ? [input.value || 'on'] : [];
  if (type === 'file' || input.disabled) return [];
  return [input.value];
}

function controlValues(raw: Element, submitter: HTMLInputElement): string[] {
  if (raw instanceof HTMLInputElement) return inputValues(raw, submitter);
  if (raw instanceof HTMLSelectElement) {
    return raw.disabled ? [] : [...raw.selectedOptions].map((opt) => opt.value);
  }
  if (raw instanceof HTMLTextAreaElement) return raw.disabled ? [] : [raw.value];
  return [];
}

/** ブラウザがフォームを送るときと同じ規則で、POST 本文を組み立てる */
function serializeMailheadPost(
  form: HTMLFormElement,
  submitter: HTMLInputElement,
): URLSearchParams {
  const p = new URLSearchParams();
  for (const raw of form.elements) {
    if (!(raw instanceof HTMLElement)) continue;
    const name = (raw as HTMLInputElement).name;
    if (!name) continue;
    for (const value of controlValues(raw, submitter)) p.append(name, value);
  }
  return p;
}

function syncInputValueById(id: string, parsed: Document): void {
  const src = parsed.getElementById(id);
  const dst = document.getElementById(id);
  if (src instanceof HTMLInputElement && dst instanceof HTMLInputElement) dst.value = src.value;
}

/** 応答ドキュメントの内容を現在のページへ反映（一覧・ナビ・ViewState） */
function applyMailheadDocumentToLive(parsed: Document): boolean {
  const tblNew = parsed.getElementById('MainContent_Table1');
  const tblLive = document.getElementById('MainContent_Table1');
  if (!(tblNew instanceof HTMLTableElement) || !(tblLive instanceof HTMLTableElement)) return false;

  tblLive.outerHTML = tblNew.outerHTML;

  const headNew = parsed.getElementById('MainContent_Table_HEAD');
  const headLive = document.getElementById('MainContent_Table_HEAD');
  if (headNew instanceof HTMLTableElement && headLive instanceof HTMLTableElement) {
    headLive.innerHTML = headNew.innerHTML;
  }

  const labNew = parsed.getElementById('MainContent_Label2');
  const labLive = document.getElementById('MainContent_Label2');
  if (labNew && labLive) labLive.textContent = labNew.textContent;

  for (const id of [
    '__VIEWSTATE',
    '__VIEWSTATEGENERATOR',
    '__EVENTVALIDATION',
    '__EVENTTARGET',
    '__EVENTARGUMENT',
  ]) {
    syncInputValueById(id, parsed);
  }

  const selNew = parsed.getElementById('MainContent_ddlst1');
  const selLive = document.getElementById('MainContent_ddlst1');
  if (selNew instanceof HTMLSelectElement && selLive instanceof HTMLSelectElement) {
    selLive.innerHTML = selNew.innerHTML;
    selLive.value = selNew.value;
  }

  return true;
}

async function fetchMailheadPost(submitter: HTMLInputElement): Promise<Document> {
  const form = submitter.form ?? getMailheadForm();
  if (!form) throw new Error('mailhead form not found');

  const url = new URL(form.action || window.location.href, window.location.href).href;
  const body = serializeMailheadPost(form, submitter).toString();

  const res = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
    body,
  });

  const text = await res.text();
  const doc = new DOMParser().parseFromString(text, 'text/html');
  if (!res.ok) throw new Error(`mailhead HTTP ${res.status}`);

  const parseErr = doc.querySelector('parsererror');
  if (parseErr) throw new Error('mailhead response parse error');

  if (!doc.getElementById('MainContent_Table1')) {
    throw new Error('mailhead response missing list');
  }

  return doc;
}

/** 受信一覧のページャーのボタンを押したことにして、次の一覧をページを読み直さずに取ってきて差し替える */
export async function runMailheadPagerAsync(submitterId: string): Promise<void> {
  const el = document.getElementById(submitterId);
  if (!(el instanceof HTMLInputElement)) return;
  if (el.disabled) return;
  const doc = await fetchMailheadPost(el);
  if (!applyMailheadDocumentToLive(doc)) throw new Error('apply mailhead DOM failed');
}
