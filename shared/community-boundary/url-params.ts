/** ポータル URL ↔ /app iframe のディープリンクパラメータ契約 */

export const COMMUNITY_URL_PARAM_KEYS = [
  'ca',
  'cp',
  'cu',
  'cq',
  'ct',
  'cpost',
  'cm',
  'cc',
  'cauth',
] as const;

export type CommunityUrlParamKey = (typeof COMMUNITY_URL_PARAM_KEYS)[number];

export const COMMUNITY_URL_PARAM_KEY_SET = new Set<string>(COMMUNITY_URL_PARAM_KEYS);

/** サーバー community-url.ts と同じ上限 */
export const COMMUNITY_URL_LIMITS: Record<CommunityUrlParamKey, number> = {
  ca: 1,
  cp: 16,
  cu: 12,
  cq: 40,
  ct: 15,
  cpost: 80,
  cm: 16,
  cc: 16,
  cauth: 16,
};

export function trimCommunityUrlValue(key: string, value: string): string {
  const max = COMMUNITY_URL_LIMITS[key as CommunityUrlParamKey];
  return value.trim().slice(0, max ?? 128);
}
