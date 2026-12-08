/**
 * Cplan の共通ヘッダー（ロゴ・利用者名・言語切替・ログアウト）。
 */

import { useCallback, useState } from 'react';
import type { CplanSnapshot } from '../../../domain/cplan/types';
import { activateNativeLink } from './cplan-native';

const CPLAN_LOGO_SRC = '/gakusei/web/Images/CustomImage/logo_kcg.png';

const normalizeText = (value: string | null | undefined) =>
  value?.replace(/\s+/g, ' ').trim() ?? '';

export function CplanLogo() {
  const [src, setSrc] = useState(CPLAN_LOGO_SRC);
  const [ready, setReady] = useState(false);

  const processLogo = useCallback(
    (image: HTMLImageElement) => {
      if (src !== CPLAN_LOGO_SRC) {
        setReady(true);
        return;
      }
      try {
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) throw new Error('Canvas is unavailable');
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        const dark = [23, 23, 23] as const;
        for (let index = 0; index < pixels.data.length; index += 4) {
          const red = pixels.data[index];
          const green = pixels.data[index + 1];
          const blue = pixels.data[index + 2];
          // The source logo is magenta composited onto white. Its green channel
          // represents how much of that white background remains at each edge pixel.
          const whiteMix = green / 255;
          pixels.data[index] = Math.max(0, Math.round(red - whiteMix * (255 - dark[0])));
          pixels.data[index + 1] = Math.max(0, Math.round(green - whiteMix * (255 - dark[1])));
          pixels.data[index + 2] = Math.max(0, Math.round(blue - whiteMix * (255 - dark[2])));
        }
        context.putImageData(pixels, 0, 0);
        setSrc(canvas.toDataURL('image/png'));
      } catch {
        setReady(true);
      }
    },
    [src],
  );

  return (
    <img
      className={ready ? '' : 'p-cplan-logo-processing'}
      src={src}
      alt="KCG"
      onLoad={(event) => processLogo(event.currentTarget)}
    />
  );
}

export function CplanHeader({ snapshot }: { snapshot: CplanSnapshot }) {
  const text =
    snapshot.culture === 'ja'
      ? { product: 'キャンパスプラン Web', language: 'English', logout: 'ログアウト' }
      : { product: 'Campus Plan Web', language: '日本語', logout: 'Logout' };

  const changeLanguage = useCallback(() => {
    const url = new URL(location.href);
    url.searchParams.set('culture', snapshot.culture === 'ja' ? 'en' : 'ja');
    location.assign(url.href);
  }, [snapshot.culture]);

  const logout = useCallback(() => {
    const native =
      document.getElementById('hdrMenu_lbtnLogout') ??
      document.getElementById('ucMainHeader_hdrMenuV2_lbtnLogout');
    if (native instanceof HTMLAnchorElement) {
      activateNativeLink({ label: normalizeText(native.textContent), element: native });
      return;
    }
    if (native instanceof HTMLElement) {
      native.click();
      return;
    }
    location.assign('LoginForm.aspx');
  }, []);

  return (
    <header className="p-cplan-header">
      <div className="p-cplan-header-inner">
        <a className="p-cplan-brand" href="/gakusei/web/CplanMenuWeb/UI/MainMenuV2.aspx">
          <CplanLogo />
          <span>{text.product}</span>
        </a>
        <div className="p-cplan-header-actions">
          {snapshot.userName ? <span className="p-cplan-user">{snapshot.userName}</span> : null}
          <button type="button" className="p-cplan-secondary" onClick={changeLanguage}>
            <svg aria-hidden viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            <span>{text.language}</span>
          </button>
          <button type="button" className="p-cplan-logout" onClick={logout}>
            <svg aria-hidden viewBox="0 0 24 24">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>{text.logout}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
