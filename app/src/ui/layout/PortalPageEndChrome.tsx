/**
 * オーバーレイの末尾に並べるもの一式（フッター、カレンダーの吹き出しの入れ物、右下のボタン）。
 * カレンダーのツールチップと右クリックメニューの仕掛けもここで付ける。
 */

import { useCalendarInteractions } from '../calendar/use-interactions';
import { Footer } from './Footer';
import { CalendarOverlayAnchors } from './CalendarOverlayAnchors';
import { OverlayPageEndFabCluster } from './OverlayPageEndFabCluster';

/** `PortalPageEndChrome` に渡すもの */
export interface PortalPageEndChromeProps {
  onShareClick: () => void;
  /** 「先頭へ」スクロールの対象（オーバーレイのスクロールルート vs ウィンドウ） */
  scrollTopScope: 'overlay' | 'window';
  /** ルート／レイアウトが変わるたびに更新し、カレンダー用リスナーを張り直す */
  calendarInteractionEpoch: string | number;
}

/** フッター、カレンダーの吹き出しの入れ物、右下のボタンをこの順に並べる */
export function PortalPageEndChrome({
  onShareClick,
  scrollTopScope,
  calendarInteractionEpoch,
}: PortalPageEndChromeProps) {
  useCalendarInteractions(calendarInteractionEpoch);

  return (
    <>
      <Footer />
      <CalendarOverlayAnchors />
      <OverlayPageEndFabCluster onShareClick={onShareClick} scrollTopScope={scrollTopScope} />
    </>
  );
}
