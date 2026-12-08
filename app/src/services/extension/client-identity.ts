/** 開発者のサーバー（お知らせ・アンケート・「みんなの活動」）へ送る要求に付けるヘッダー（拡張の版、匿名の利用者 ID、署名）を作る。 */

import {
  CLIENT_SIGNATURE_HEADER,
  CLIENT_TIMESTAMP_HEADER,
  signTelemetryRequest,
} from '../../contract/telemetry-auth';
import {
  CLIENT_INSTALL_AT_HEADER,
  CLIENT_LAST_UPDATED_AT_HEADER,
  CLIENT_USER_ID_HEADER,
  EXTENSION_VERSION_HEADER,
} from '../../contract/origins';
import { readEmbeddedTelemetrySecret } from '../../contract/telemetry-secret';
import { readExtensionVersion } from './version';
import { getOrCreateClientUserId, readClientUserIdForTelemetry } from './client-user-id';
import { getClientLifecycleTimestamps } from './client-lifecycle';

/**
 * notice / survey / community-access 等へ付与するテレメトリヘッダー。
 * ID は初回チュートリアルが済むまで付けない（requireUserId のときは作ってでも付ける）。
 */
export async function buildClientTelemetryHeaders(
  method: string,
  pathname: string,
  { requireUserId = false }: { requireUserId?: boolean } = {},
): Promise<Record<string, string>> {
  const [userId, lifecycle] = await Promise.all([
    requireUserId ? getOrCreateClientUserId() : readClientUserIdForTelemetry(),
    getClientLifecycleTimestamps(),
  ]);
  const headers: Record<string, string> = {
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    Pragma: 'no-cache',
    [CLIENT_INSTALL_AT_HEADER]: lifecycle.installAt,
    [CLIENT_LAST_UPDATED_AT_HEADER]: lifecycle.lastUpdatedAt,
  };
  if (userId) headers[CLIENT_USER_ID_HEADER] = userId;
  const version = readExtensionVersion();
  if (version) headers[EXTENSION_VERSION_HEADER] = version;

  const secret = readEmbeddedTelemetrySecret();
  if (secret) {
    const signed = await signTelemetryRequest(secret, method, pathname);
    headers[CLIENT_TIMESTAMP_HEADER] = signed.timestamp;
    headers[CLIENT_SIGNATURE_HEADER] = signed.signature;
  }

  return headers;
}
