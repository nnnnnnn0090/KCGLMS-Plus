/**
 * King LMS コース一覧の React コンテキスト。
 * ホームページでストレージから読み込み、カレンダーパネルで参照する。
 */

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { SK } from '../../contract/storage-keys';
import { useSettings } from './settings';
import storage from '../../services/storage';

/** King LMS のコース 1 つ（名前と URL） */
export type CourseRow = { displayName?: string; externalAccessUrl?: string };

function isCourseRow(x: unknown): x is CourseRow {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  if (o.displayName != null && typeof o.displayName !== 'string') return false;
  if (o.externalAccessUrl != null && typeof o.externalAccessUrl !== 'string') return false;
  return true;
}

function isCourseRowArray(x: unknown): x is CourseRow[] {
  return Array.isArray(x) && x.every(isCourseRow);
}

/** 保存してあるコース一覧を読む。形が違えば空 */
export async function readStoredCourses(): Promise<CourseRow[]> {
  const data = await storage.get(SK.kingLmsCourses);
  const rows = data[SK.kingLmsCourses];
  return isCourseRowArray(rows) ? rows : [];
}

interface CoursesContextValue {
  courses: CourseRow[];
  setCourses: (rows: CourseRow[]) => void;
}

const CoursesContext = createContext<CoursesContextValue | null>(null);

/** コース一覧を読み込み、保存が変わったら読み直す */
export function CoursesProvider({ children }: { children: ReactNode }) {
  const { settingsReady } = useSettings();
  const [courses, setCourses] = useState<CourseRow[]>([]);

  useEffect(() => {
    if (!settingsReady) return;
    let cancelled = false;
    void readStoredCourses().then((rows) => {
      if (!cancelled && rows.length > 0) setCourses(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [settingsReady]);

  const value = useMemo(() => ({ courses, setCourses }), [courses]);
  return <CoursesContext.Provider value={value}>{children}</CoursesContext.Provider>;
}

/** コース一覧 */
export function useCourses(): CoursesContextValue {
  const ctx = useContext(CoursesContext);
  if (!ctx) throw new Error('useCourses は CoursesProvider の中で使ってください');
  return ctx;
}
