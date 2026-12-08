/** マスコットの絵を出すかどうかの切り替え。絵の見本と、絵の作者の表記を添える。 */

import { useId } from 'react';
import calendarMascotUrl from '../../assets/mascot-display.webp';
import homeCornerCharacterUrl from '../../assets/914_20260621035718-display.webp';
import { MASCOT_ILLUSTRATOR_NAME, MASCOT_ILLUSTRATOR_URL } from '../shared/mascot-credit';

type MascotArtwork = 'calendar' | 'homeCorner';

interface MascotDecorationSettingProps {
  checked: boolean;
  label: string;
  artwork: MascotArtwork;
  onChange: (checked: boolean) => void;
}

/** 見本の絵つきの切り替え */
export function MascotDecorationSetting({
  checked,
  label,
  artwork,
  onChange,
}: MascotDecorationSettingProps) {
  const inputId = useId();
  const imageUrl = artwork === 'calendar' ? calendarMascotUrl : homeCornerCharacterUrl;

  return (
    <div className={`p-mascot-setting p-mascot-setting--${artwork}`}>
      <div className="p-mascot-setting-preview" aria-hidden="true">
        <img src={imageUrl} alt="" />
      </div>
      <div className="p-mascot-setting-copy">
        <label htmlFor={inputId}>{label}</label>
        {MASCOT_ILLUSTRATOR_NAME && MASCOT_ILLUSTRATOR_URL ? (
          <p>
            <span>Illustration by</span>{' '}
            <a href={MASCOT_ILLUSTRATOR_URL} target="_blank" rel="noopener noreferrer">
              {MASCOT_ILLUSTRATOR_NAME}
            </a>
          </p>
        ) : null}
      </div>
      <label className="p-mascot-setting-switch" htmlFor={inputId}>
        <input
          id={inputId}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span aria-hidden="true" />
      </label>
    </div>
  );
}
