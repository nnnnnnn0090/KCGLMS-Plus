/**
 * ダイアログの中でフォーカスを回す（Tab で最後から最初へ、Shift+Tab で最初から最後へ）。
 * ダイアログの外にフォーカスがあるときも、中へ戻す。
 */

/** キーの押下のうち、ここで使うところ（DOM の KeyboardEvent と React のイベントの両方を受ける） */
interface TabKeyEvent {
  key: string;
  shiftKey: boolean;
  preventDefault: () => void;
}

/** Tab なら、フォーカスを `focusables` の中で回す。回したら true */
export function cycleTabFocus(
  event: TabKeyEvent,
  focusables: readonly HTMLElement[],
  container: Element | null,
): boolean {
  if (event.key !== 'Tab' || focusables.length === 0) return false;
  const first = focusables[0]!;
  const last = focusables[focusables.length - 1]!;
  const active = document.activeElement;
  const outside = !container?.contains(active);
  if (event.shiftKey && (active === first || outside)) {
    event.preventDefault();
    last.focus();
    return true;
  }
  if (!event.shiftKey && (active === last || outside)) {
    event.preventDefault();
    first.focus();
    return true;
  }
  return false;
}
