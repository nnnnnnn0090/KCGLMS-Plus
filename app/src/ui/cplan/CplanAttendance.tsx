/**
 * Cplan の学生出欠登録。入力はオーバーレイで受け取り、送信は元のページのフォームで行う。
 */

import { useState, type FormEvent } from 'react';
import type { CplanAttendanceSnapshot, CplanSnapshot } from '../../domain/cplan/types';
import { CplanHeader } from './CplanHeader';
import { CplanIcon } from './CplanIcon';
import { submitAspNetPostBack } from './cplan-native';

const ATTENDANCE_TEXT = {
  ja: {
    home: 'ホーム',
    title: '学生出欠登録',
    course: '講義',
    date: '日付',
    period: '時限',
    teacher: '教員',
    result: '登録結果',
    password: 'ワンタイムパスワード',
    submit: '出席登録',
  },
  en: {
    home: 'Home',
    title: 'Student attendance',
    course: 'Course',
    date: 'Date',
    period: 'Period',
    teacher: 'Instructor',
    result: 'Registration status',
    password: 'One-time password',
    submit: 'Register attendance',
  },
} as const;

type AttendanceText = (typeof ATTENDANCE_TEXT)[keyof typeof ATTENDANCE_TEXT];

/** 講義を選び直すと、元のページが再読み込みしてその講義の内容に変わる */
function changeNativeCourse(value: string): void {
  const native = document.getElementById('ddlRishuKogiList');
  if (!(native instanceof HTMLSelectElement)) return;
  native.value = value;
  submitAspNetPostBack(native, native.name || 'ddlRishuKogiList', '');
}

function submitNativeAttendance(password: string): void {
  const nativePassword = document.getElementById('txtOnetimePass');
  const nativeSubmit = document.getElementById('btnUpdate');
  if (!(nativePassword instanceof HTMLInputElement)) return;
  if (!(nativeSubmit instanceof HTMLInputElement) && !(nativeSubmit instanceof HTMLButtonElement)) {
    return;
  }
  nativePassword.value = password;
  nativeSubmit.click();
}

function AttendanceDetails({
  attendance,
  text,
}: {
  attendance: CplanAttendanceSnapshot;
  text: AttendanceText;
}) {
  const resultRegistered =
    attendance.result && !/^(?:未登録|not registered)$/i.test(attendance.result);
  const rows: Array<[string, string]> = [
    [text.date, attendance.date],
    [text.period, attendance.period],
    [text.teacher, attendance.teacher],
  ];
  return (
    <dl className="p-cplan-attendance-details">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || '-'}</dd>
        </div>
      ))}
      <div>
        <dt>{text.result}</dt>
        <dd className={resultRegistered ? 'is-registered' : ''}>{attendance.result || '-'}</dd>
      </div>
    </dl>
  );
}

function AttendancePasswordFields({
  attendance,
  text,
  password,
  onPasswordChange,
}: {
  attendance: CplanAttendanceSnapshot;
  text: AttendanceText;
  password: string;
  onPasswordChange: (value: string) => void;
}) {
  return (
    <>
      <label className="p-cplan-field">
        <span>{text.password}</span>
        <input
          autoComplete="one-time-code"
          inputMode="numeric"
          maxLength={attendance.passwordMaxLength}
          value={password}
          onChange={(event) => onPasswordChange(event.target.value)}
        />
      </label>
      {attendance.message ? <p className="p-cplan-attendance-help">{attendance.message}</p> : null}
      <button className="p-cplan-submit" type="submit" disabled={!password.trim()}>
        {text.submit}
      </button>
    </>
  );
}

function AttendanceForm({
  attendance,
  text,
}: {
  attendance: CplanAttendanceSnapshot;
  text: AttendanceText;
}) {
  const [course, setCourse] = useState(attendance.selectedCourse);
  const [password, setPassword] = useState(attendance.passwordValue);

  const submitAttendance = (event: FormEvent) => {
    event.preventDefault();
    submitNativeAttendance(password);
  };

  return (
    <form className="p-cplan-attendance-card" onSubmit={submitAttendance}>
      {attendance.success ? (
        <p className="p-cplan-attendance-success" role="status">
          {attendance.success}
        </p>
      ) : null}
      <label className="p-cplan-field">
        <span>{text.course}</span>
        <select
          value={course}
          disabled={attendance.courses.length === 0}
          onChange={(event) => {
            setCourse(event.target.value);
            changeNativeCourse(event.target.value);
          }}
        >
          {attendance.courses.map((item) => (
            <option value={item.value} key={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <AttendanceDetails attendance={attendance} text={text} />
      {attendance.error ? (
        <p className="p-cplan-attendance-error" role="alert">
          {attendance.error}
        </p>
      ) : null}
      {attendance.canSubmit ? (
        <AttendancePasswordFields
          attendance={attendance}
          text={text}
          password={password}
          onPasswordChange={setPassword}
        />
      ) : null}
    </form>
  );
}

/** 出席申請の画面（授業を選んでワンタイムパスワードを送る） */
export function CplanAttendance({ snapshot }: { snapshot: CplanSnapshot }) {
  const attendance = snapshot.attendance;
  if (!attendance) return null;
  const text = ATTENDANCE_TEXT[snapshot.culture];
  const title = snapshot.title || text.title;
  return (
    <>
      <CplanHeader snapshot={snapshot} />
      <main className="p-cplan-main p-cplan-attendance">
        <nav className="p-cplan-breadcrumb">
          <a href="/gakusei/web/CplanMenuWeb/UI/MainMenuV2.aspx">{text.home}</a>
          <span>›</span>
          <span>{title}</span>
        </nav>
        <div className="p-cplan-page-head">
          <CplanIcon label="出欠" large />
          <div>
            <h1>{title}</h1>
          </div>
        </div>
        <AttendanceForm attendance={attendance} text={text} />
      </main>
    </>
  );
}
