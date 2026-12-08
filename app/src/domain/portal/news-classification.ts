/** お知らせの種類の判定。 */

import type { NewsListItem } from './types';

const LOST_PROPERTY_NEWS_TITLE = '拾得物のお知らせ';

/** 拾得物のお知らせか（件名で判定する） */
export function isLostPropertyNews(item: NewsListItem): boolean {
  return String(item.title ?? '').includes(LOST_PROPERTY_NEWS_TITLE);
}
