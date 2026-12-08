/**
 * Cplan のメニュー名から、それらしいアイコンを選んで出す。
 */

import type { ReactNode } from 'react';

/** 上から順に、ラベル（小文字化したもの）に含まれる語で選ぶ */
const ICONS: ReadonlyArray<{ match: (label: string) => boolean; svg: ReactNode }> = [
  {
    match: (label) => label === 'home',
    svg: (
      <>
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </>
    ),
  },
  {
    match: (label) => label.includes('時間割') || label.includes('timetable'),
    svg: (
      <>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </>
    ),
  },
  {
    match: (label) => label.includes('就職') || label.includes('employment'),
    svg: (
      <>
        <rect x="2" y="7" width="20" height="14" rx="2" />
        <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
      </>
    ),
  },
  {
    match: (label) => label.includes('出欠') || label.includes('attendance'),
    svg: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="8.5" cy="7" r="4" />
        <polyline points="17 11 19 13 23 9" />
      </>
    ),
  },
  {
    match: (label) => label.includes('シラバス') || label.includes('syllabus'),
    svg: (
      <>
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </>
    ),
  },
  {
    match: (label) => label.includes('カルテ') || label.includes('chart'),
    svg: (
      <>
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </>
    ),
  },
  {
    match: (label) => ['申請', 'apply', 'application'].some((word) => label.includes(word)),
    svg: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
      </>
    ),
  },
  {
    match: (label) => ['企業', 'enterprise', 'seminar'].some((word) => label.includes(word)),
    svg: (
      <>
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </>
    ),
  },
];

const FOLDER_ICON = (
  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
);

/** メニューの項目名に合うアイコン */
export function CplanIcon({ label, large = false }: { label: string; large?: boolean }) {
  const normalized = label.toLowerCase();
  const svg = ICONS.find((icon) => icon.match(normalized))?.svg ?? FOLDER_ICON;
  return (
    <span className={`p-cplan-icon${large ? ' p-cplan-icon--large' : ''}`} aria-hidden>
      <svg viewBox="0 0 24 24">{svg}</svg>
    </span>
  );
}
