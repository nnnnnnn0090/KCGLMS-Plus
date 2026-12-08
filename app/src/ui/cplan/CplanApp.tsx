/**
 * Campus Plan（cplan）のページを拡張の見た目で描き直す画面。
 *
 * 入力や送信は元のページのフォームに書き戻して行うので、Campus Plan 側の処理はそのまま動く。
 */

import { useCallback, useMemo, useState, type FormEvent } from 'react';
import type { CplanSnapshot } from '../../domain/cplan/types';
import { sanitizeHostHtml } from '../../lib/dom';
import { CplanAttendance } from './CplanAttendance';
import { CplanHeader, CplanLogo } from './CplanHeader';
import { CplanIcon } from './CplanIcon';
import { activateNativeLink } from './cplan-native';

function CplanLogin({ snapshot }: { snapshot: CplanSnapshot }) {
  const ja = snapshot.culture === 'ja';
  const [userId, setUserId] = useState(
    () => (document.getElementById('txtUserID') as HTMLInputElement | null)?.value ?? '',
  );
  const [password, setPassword] = useState('');

  const submit = useCallback(
    (event: FormEvent) => {
      event.preventDefault();
      const nativeUser = document.getElementById('txtUserID') as HTMLInputElement | null;
      const nativePassword = document.getElementById('txtPassword') as HTMLInputElement | null;
      if (nativeUser) nativeUser.value = userId;
      if (nativePassword) nativePassword.value = password;
      (document.getElementById('btnLogin2') as HTMLElement | null)?.click();
    },
    [password, userId],
  );

  const changeLanguage = useCallback(() => {
    const url = new URL(location.href);
    url.searchParams.set('culture', ja ? 'en' : 'ja');
    location.assign(url.href);
  }, [ja]);

  return (
    <div className="p-cplan-login-screen">
      <div className="p-cplan-login-brand">
        <CplanLogo />
        <span>{ja ? 'キャンパスプラン Web' : 'Campus Plan Web'}</span>
      </div>
      <form className="p-cplan-login-card" onSubmit={submit}>
        <h1>{ja ? 'ログイン' : 'Login'}</h1>
        <p>{ja ? 'アカウント情報を入力してください' : 'Enter your account information'}</p>
        <label>
          <span>{ja ? 'ユーザーID' : 'User ID'}</span>
          <input
            autoComplete="username"
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
          />
        </label>
        <label>
          <span>{ja ? 'パスワード' : 'Password'}</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <button className="p-cplan-submit" type="submit">
          {ja ? 'ログイン' : 'Login'}
        </button>
        <button className="p-cplan-language-link" type="button" onClick={changeLanguage}>
          {ja ? 'English' : '日本語'}
        </button>
      </form>
    </div>
  );
}

function CplanMain({ snapshot }: { snapshot: CplanSnapshot }) {
  const ja = snapshot.culture === 'ja';
  return (
    <>
      <CplanHeader snapshot={snapshot} />
      <main className="p-cplan-main">
        <nav className="p-cplan-breadcrumb">
          <span>{ja ? 'ホーム' : 'Home'}</span>
        </nav>
        <div className="p-cplan-page-head">
          <CplanIcon label="home" large />
          <div>
            <h1>{ja ? 'ホーム' : 'Home'}</h1>
          </div>
        </div>
        <div className="p-cplan-grid">
          {snapshot.links.map((link, index) => (
            <button
              type="button"
              className="p-cplan-service"
              onClick={() => activateNativeLink(link)}
              key={`${link.label}-${index}`}
            >
              <CplanIcon label={link.label} />
              <span className="p-cplan-item-copy">
                <span>{link.label}</span>
              </span>
            </button>
          ))}
        </div>
        {snapshot.announcementHtml ? (
          <section className="p-cplan-notice">
            <h2>{ja ? 'お知らせ' : 'Announcements'}</h2>
            <div
              dangerouslySetInnerHTML={{ __html: sanitizeHostHtml(snapshot.announcementHtml) }}
            />
          </section>
        ) : null}
      </main>
    </>
  );
}

function CplanCategory({ snapshot }: { snapshot: CplanSnapshot }) {
  const ja = snapshot.culture === 'ja';
  const title = snapshot.title || (ja ? 'メニュー' : 'Menu');
  return (
    <>
      <CplanHeader snapshot={snapshot} />
      <main className="p-cplan-main">
        <nav className="p-cplan-breadcrumb">
          <a href="MainMenuV2.aspx">{ja ? 'ホーム' : 'Home'}</a>
          <span>›</span>
          <span>{title}</span>
        </nav>
        <div className="p-cplan-page-head">
          <CplanIcon label={title} large />
          <div>
            <span>{ja ? 'カテゴリ' : 'Category'}</span>
            <h1>{title}</h1>
          </div>
        </div>
        <div className="p-cplan-list">
          {snapshot.links.map((link, index) => (
            <button
              type="button"
              className="p-cplan-list-item"
              onClick={() => activateNativeLink(link)}
              key={`${link.label}-${index}`}
            >
              <CplanIcon label={link.label} />
              <span className="p-cplan-item-copy">
                <strong>{link.label}</strong>
                {link.description ? <small>{link.description}</small> : null}
              </span>
              <b aria-hidden>›</b>
            </button>
          ))}
        </div>
        <a className="p-cplan-back" href="MainMenuV2.aspx">
          <svg aria-hidden viewBox="0 0 24 24">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          <span>{ja ? '戻る' : 'Back'}</span>
        </a>
      </main>
    </>
  );
}

/** ページの種類（ログイン・メニュー・出席申請）に応じた画面 */
export function CplanApp({ snapshot }: { snapshot: CplanSnapshot }) {
  const content = useMemo(() => {
    if (snapshot.route === 'login') return <CplanLogin snapshot={snapshot} />;
    if (snapshot.route === 'category') return <CplanCategory snapshot={snapshot} />;
    if (snapshot.route === 'attendance') return <CplanAttendance snapshot={snapshot} />;
    return <CplanMain snapshot={snapshot} />;
  }, [snapshot]);
  return content;
}
