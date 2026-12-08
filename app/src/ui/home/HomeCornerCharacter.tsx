/** ホームの右下に出すキャラクター（設定で出す・出さないを選べる）。 */

import characterUrl from '../../assets/914_20260621035718-display.webp';

/** キャラクターの絵 */
export function HomeCornerCharacter() {
  return (
    <img
      className="p-home-corner-character"
      src={characterUrl}
      alt=""
      decoding="async"
      aria-hidden="true"
    />
  );
}
