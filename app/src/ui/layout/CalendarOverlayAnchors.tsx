/**
 * カレンダーのツールチップと右クリックメニューの入れ物（中身は空）。
 * 位置と中身は `useCalendarInteractions` が ref を通して決める。`#portal-overlay` の末尾近くに置く。
 */

import { useCalendarOverlayUiRefs } from '../context/calendarOverlayUi';
import { useI18n } from '../i18n';

/** カレンダーのツールチップと右クリックメニューの入れ物（中身と位置は `useCalendarInteractions` が決める） */
export function CalendarOverlayAnchors() {
  const { t } = useI18n();
  const { hoverPopRef, ctxMenuRef, btnSylRef, btnKingRef } = useCalendarOverlayUiRefs();

  return (
    <>
      <div
        ref={hoverPopRef}
        id="p-cal-hover-pop"
        className="p-cal-hover-pop"
        hidden
        role="tooltip"
      />

      <div
        ref={ctxMenuRef}
        id="p-cal-ctx-menu"
        className="p-cal-ctx-menu"
        hidden
        role="menu"
        aria-label={t.calendar.contextMenuAria}
      >
        <button
          type="button"
          ref={btnSylRef}
          id="p-cal-ctx-syllabus"
          className="p-cal-ctx-item"
          role="menuitem"
        >
          {t.calendar.openSyllabus}
        </button>
        <button
          type="button"
          ref={btnKingRef}
          id="p-cal-ctx-kinglms"
          className="p-cal-ctx-item"
          role="menuitem"
        >
          {t.calendar.openKingLms}
        </button>
      </div>
    </>
  );
}
