/** 拡張テレメトリ署名（Web `lib/contract/telemetry-auth.ts` と一致） */

export const CLIENT_TIMESTAMP_HEADER = 'X-KCG-Portal-Timestamp' as const;

/** 署名を入れるヘッダー名 */
export const CLIENT_SIGNATURE_HEADER = 'X-KCG-Portal-Signature' as const;

/** 署名の有効期間（サーバー側も同じ値で古い要求を断る） */
export const TELEMETRY_MAX_AGE_MS = 10_000;

/** 端末の時計が進んでいるときに許す差 */
export const TELEMETRY_MAX_FUTURE_SKEW_MS = 5_000;

/** 署名する文字列（時刻・メソッド・パスを決まった形でつないだもの） */
export function buildTelemetryCanonicalString(
  timestampMs: string,
  method: string,
  pathname: string,
): string {
  return `${timestampMs}\n${method.toUpperCase()}\n${pathname}`;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const keyBytes = new TextEncoder().encode(secret);
  return crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
}

/** 要求に付ける時刻と HMAC-SHA256 の署名を作る */
export async function signTelemetryRequest(
  secret: string,
  method: string,
  pathname: string,
  timestampMs = Date.now(),
): Promise<{ timestamp: string; signature: string }> {
  const key = await importHmacKey(secret);
  const timestamp = String(timestampMs);
  const canonical = buildTelemetryCanonicalString(timestamp, method, pathname);
  const signatureBytes = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(canonical)),
  );
  return { timestamp, signature: bytesToBase64Url(signatureBytes) };
}
