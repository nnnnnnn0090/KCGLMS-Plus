/**
 * 「みんなの活動」を初めて開くときの注意と同意。
 */

import { useState } from 'react';
import { messagesForLanguage } from '../../domain/i18n/messages';
import { type AppLanguage } from '../../domain/i18n/languages';

/** 「みんなの活動」を初めて開くときの注意書きと同意のダイアログ */
export function CommunityConsentDialog({
  language,
  onCancel,
  onAccept,
}: {
  language: AppLanguage;
  onCancel: () => void;
  onAccept: () => void;
}) {
  const consent = messagesForLanguage(language).community.consent;
  const [confirmed, setConfirmed] = useState(false);
  return (
    <div className="p-community-consent-layer" role="presentation">
      <section
        className="p-community-consent"
        role="dialog"
        aria-modal="true"
        aria-labelledby="p-community-consent-title"
      >
        <div className="p-community-consent-mark" aria-hidden="true">
          !
        </div>
        <small>{consent.preamble}</small>
        <h2 id="p-community-consent-title">{consent.title}</h2>
        <p>{consent.body}</p>
        <ul>
          {consent.bullets.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <label className="p-community-consent-check">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.currentTarget.checked)}
          />
          <span>{consent.checkbox}</span>
        </label>
        <footer>
          <button type="button" onClick={onCancel}>
            {consent.cancel}
          </button>
          <button className="is-primary" type="button" disabled={!confirmed} onClick={onAccept}>
            {consent.accept}
          </button>
        </footer>
      </section>
    </div>
  );
}
