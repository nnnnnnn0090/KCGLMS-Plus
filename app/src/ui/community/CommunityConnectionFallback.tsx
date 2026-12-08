/** 「みんなの活動」につながらないとき・つなぎ直しているときに、iframe の代わりに出す表示。 */

import { Loader2, WifiOff } from 'lucide-react';
import './community-connection-status.css';
import type { I18nMessages } from '../../domain/i18n/messages';

/** つながらない理由 */
export type CommunityConnectionReason =
  'reconnecting' | 'health_failed' | 'gate_failed' | 'ready_timeout' | 'disconnected';

/** portal-community-server の CommunityConnectionOverlay と同じ見た目 */
export function CommunityConnectionFallback({
  messages,
  reason,
  onRetry,
  onClose,
}: {
  messages: I18nMessages['community']['connection'];
  reason: CommunityConnectionReason;
  onRetry: () => void;
  onClose: () => void;
}) {
  const connecting = reason === 'reconnecting';
  const title = connecting
    ? messages.reconnecting
    : reason === 'gate_failed'
      ? messages.gateFailed
      : reason === 'ready_timeout'
        ? messages.readyTimeout
        : reason === 'health_failed'
          ? messages.serverUnavailable
          : messages.disconnected;

  const body = connecting
    ? messages.checkingNetwork
    : reason === 'gate_failed'
      ? messages.gateFailed
      : reason === 'ready_timeout'
        ? messages.readyTimeout
        : messages.maintenanceHint;

  return (
    <div
      className="community-connection-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="community-connection-overlay-title"
      aria-describedby="community-connection-overlay-body"
    >
      <section className="community-connection-dialog">
        <span
          className={`community-connection-status${connecting ? ' is-connecting' : ''}`}
          aria-hidden
        >
          <span
            className={`community-connection-icon ${connecting ? 'is-spinning' : 'is-pulsing'}`}
          >
            {connecting ? <Loader2 size={26} /> : <WifiOff size={26} />}
          </span>
        </span>
        <p className="community-connection-eyebrow">CONNECTION</p>
        <h2 id="community-connection-overlay-title" className="community-connection-title">
          {title}
        </h2>
        <p id="community-connection-overlay-body" className="community-connection-body">
          {body}
        </p>
        <ul className="community-connection-hints">
          <li>{messages.bulletOutage}</li>
          <li>{messages.bulletNetwork}</li>
        </ul>
        <div className="community-connection-actions">
          <button
            type="button"
            disabled={connecting}
            onClick={onRetry}
            className="community-connection-retry"
          >
            {connecting ? messages.connecting : messages.reconnect}
          </button>
          <button type="button" onClick={onClose} className="community-connection-close">
            {messages.close}
          </button>
        </div>
      </section>
    </div>
  );
}
