/** @vitest-environment jsdom */
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { DEMO_PAGE_FIELDS } from '../../domain/extension/portal-demo/page-fields';
import { installDemoPortalApi } from './portal-demo-hook';

/** XHR を送り、load まで待って中身を返す */
function sendXhr(method: string, url: string, body?: string) {
  return new Promise<{ status: number; text: string; type: string | null; events: string[] }>(
    (resolve) => {
      const xhr = new XMLHttpRequest();
      const events: string[] = [];
      xhr.onreadystatechange = () => events.push(`readystate:${xhr.readyState}`);
      xhr.addEventListener('load', () => events.push('load'));
      xhr.addEventListener('loadend', () => {
        events.push('loadend');
        resolve({
          status: xhr.status,
          text: xhr.responseText,
          type: xhr.getResponseHeader('Content-Type'),
          events,
        });
      });
      xhr.open(method, url);
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.send(body);
    },
  );
}

describe('デモデータのモードの XHR', () => {
  beforeAll(() => {
    // ポータルが HTML に書く利用者ごとの値（オーバーレイの中のものは書き換えない）
    document.body.innerHTML = `
      <span class="profile"><a href="/portal/Profile">本物 太郎さん</a></span>
      <input type="hidden" id="canAccessNewsReply" value="0">
      <div id="userId" style="display:none">u123</div>
      <ul class="checkList">
        <li><input type="checkbox" value="本物の配信元" name="sender" id="nhb-001"><label for="nhb-001" class="Check">本物の配信元</label></li>
      </ul>
      <ul class="checkList">
        <li><input type="checkbox" value="001" name="category" id="cat-001"><label for="cat-001" class="Check">学校より / School Announcements</label></li>
      </ul>
      <div id="portal-overlay"><span class="profile"><a href="#">オーバーレイ</a></span></div>`;
    installDemoPortalApi();
  });

  it('HTML の名前と返信の可否をデモの値に書き換える（オーバーレイの中は触らない）', () => {
    const links = document.querySelectorAll('span.profile a');
    expect(links[0]?.textContent).toBe(DEMO_PAGE_FIELDS.profileName);
    expect(links[1]?.textContent).toBe('オーバーレイ');
    expect((document.getElementById('canAccessNewsReply') as HTMLInputElement).value).toBe('1');
    expect(document.getElementById('userId')?.textContent).toBe(DEMO_PAGE_FIELDS.userId);
  });

  it('配信元の選択肢を架空のお知らせの配信元にそろえ、カテゴリは本物のまま残す', () => {
    const senders = [...document.querySelectorAll<HTMLInputElement>('input[name="sender"]')];
    expect(senders.map((i) => i.value)).toEqual([...DEMO_PAGE_FIELDS.newsSenders]);
    for (const input of senders) {
      expect(document.querySelector(`label[for="${input.id}"]`)?.textContent).toBe(input.value);
    }
    expect(document.querySelectorAll('input[name="category"]')).toHaveLength(1);
  });

  it('本物へは送らず、レスポンスとして架空の結果を返す', async () => {
    const realSend = vi.spyOn(XMLHttpRequest.prototype, 'send');
    const res = await sendXhr('GET', '/portal/api/NewsTopCountHome');
    realSend.mockRestore();
    expect(res.status).toBe(200);
    expect(res.type).toMatch(/application\/json/);
    // open で 1、届いたら 4 → load → loadend（本物の XHR と同じ順）
    expect(res.events).toEqual(['readystate:1', 'readystate:4', 'load', 'loadend']);
    const items: unknown = JSON.parse(res.text);
    expect(Array.isArray(items) && items.length).toBe(29);
  });

  it('POST の中身も受け取って状態に反映する（スター）', async () => {
    const list = JSON.parse((await sendXhr('GET', '/portal/api/NewsTopCountHome')).text) as {
      id: number | string;
    }[];
    const id = String(list[0]!.id);
    const add = await sendXhr(
      'POST',
      '/portal/api/DeliveredNews/AddFavourite',
      JSON.stringify({ newsId: id }),
    );
    expect(add.status).toBe(200);
    const favs = await sendXhr('GET', '/portal/api/DeliveredNews/GetFavourites');
    expect(favs.text).toContain(id);
  });

  it('fetch にも同じ形で返す', async () => {
    const res = await fetch('/portal/api/NewsTopCountHome');
    expect(res.status).toBe(200);
    expect((await res.json()) as unknown[]).toHaveLength(29);
  });
});
