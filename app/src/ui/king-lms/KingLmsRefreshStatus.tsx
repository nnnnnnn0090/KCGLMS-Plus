/**
 * King LMS から取り直しているあいだに出す案内（課題カレンダーと King LMS メッセージで共通）。
 * 文言の中の「King LMS」を太字にする。
 */

export function KingLmsRefreshStatus({ lead, hint }: { lead: string; hint: string }) {
  const [before, after = ''] = lead.split('King LMS');
  return (
    <div className="p-assignment-refresh-status" role="status" aria-live="polite">
      <span className="p-assignment-refresh-status__spinner" aria-hidden />
      <div className="p-assignment-refresh-status__copy">
        <p className="p-assignment-refresh-status__lead">
          {before}
          <strong>King LMS</strong>
          {after}
        </p>
        <p className="p-assignment-refresh-status__hint">{hint}</p>
      </div>
    </div>
  );
}
