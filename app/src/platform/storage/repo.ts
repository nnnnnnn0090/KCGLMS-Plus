/**
 * キーごとに型の付いた storage の読み書きと、キー単位の変更通知。
 *
 * 読み出しはすべて {@link storageClient} を通す（マイリンク同期の変更スタンプが付く）。
 * 設定パネルの項目は `domain/settings/settings.ts` の表の読み方を使い、ここで既定値を決め直さない。
 * React の外（content script の起動処理など）で 1〜2 個のキーを読むときに使う。
 */

import { INSTALL_OPEN_PENDING_KEY, SK } from '../../contract/storage-keys';
import {
  SETTING_SPECS,
  THEME_CHOICE_KEYS,
  themeChoiceFromStorage,
  type Settings,
  type ThemeChoice,
} from '../../domain/settings/settings';
import { storageClient } from './client';
import { parseStoredFlag } from './parsers';

/** 1 キーの変更を受け取る関数。キーが消えたときは undefined が届く */
type KeyListener = (value: unknown) => void;

const keyListeners = new Map<string, Set<KeyListener>>();

let unsubscribeGlobal: (() => void) | null = null;

/** storage の変更通知を 1 本だけ購読し、キーごとの購読者に配る */
function ensureGlobalListener(): void {
  if (unsubscribeGlobal) return;
  unsubscribeGlobal = storageClient.onChanged((changes, area) => {
    if (area !== 'local') return;
    for (const [key, change] of Object.entries(changes)) {
      const listeners = keyListeners.get(key);
      if (!listeners) continue;
      for (const listener of listeners) listener(change.newValue);
    }
  });
}

/**
 * 1 キーの変更を購読する。
 *
 * @returns 購読をやめる関数
 */
export function subscribeStorageKey(key: string, listener: KeyListener): () => void {
  ensureGlobalListener();
  let set = keyListeners.get(key);
  if (!set) {
    set = new Set();
    keyListeners.set(key, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) keyListeners.delete(key);
  };
}

/** 1 キーを読み、渡した読み方で型を付ける */
async function readKey<T>(key: string, parse: (raw: unknown) => T): Promise<T> {
  const snap = await storageClient.get(key);
  return parse(snap[key]);
}

/** 設定パネルの 1 項目を、設定の表の読み方で読む */
function readSetting<K extends keyof Settings>(name: K): Promise<Settings[K]> {
  const spec = SETTING_SPECS[name];
  return readKey(spec.key, spec.read as (raw: unknown) => Settings[K]);
}

/** 1 キーを書く */
async function writeKey(key: string, value: unknown): Promise<void> {
  await storageClient.set({ [key]: value });
}

/** キーごとの読み書き */
export const storageRepo = {
  /** 選んでいるテーマと自作テーマ（1 回の読み出しで取る） */
  getThemeChoice: async (): Promise<ThemeChoice> =>
    themeChoiceFromStorage(await storageClient.get([...THEME_CHOICE_KEYS])),

  /** 拡張機能のフォント */
  getFont: () => readSetting('font'),

  /** Web メール（home2）を拡張機能の画面で開くか */
  getHome2WebMailOverlay: () => readSetting('home2WebMailOverlay'),

  /** キャンパスプラン（cplan）を拡張機能の画面で開くか */
  getCplanOverlay: () => readSetting('cplanOverlay'),

  /** 「みんなの活動」の注意書きに同意したか */
  getCommunityDisclaimerAccepted: async () =>
    (await readKey(SK.communityGateConsentV3, parseStoredFlag)) &&
    (await readKey(SK.communityDisclaimerAccepted, parseStoredFlag)),
  setCommunityDisclaimerAccepted: async (v: boolean) => {
    await writeKey(SK.communityDisclaimerAccepted, v);
    await writeKey(SK.communityGateConsentV3, v);
  },

  /** 次にホームを開いたとき、課題カレンダーまでスクロールするか（1 回だけ） */
  getPortalScrollToAssignmentOnce: () => readKey(SK.portalScrollToAssignmentOnce, parseStoredFlag),
  setPortalScrollToAssignmentOnce: (v: boolean) => writeKey(SK.portalScrollToAssignmentOnce, v),

  /** インストール直後にポータルを開く予約があるか */
  getInstallOpenPending: () => readKey(INSTALL_OPEN_PENDING_KEY, parseStoredFlag),
  setInstallOpenPending: (v: boolean) => writeKey(INSTALL_OPEN_PENDING_KEY, v),
  clearInstallOpenPending: () => storageClient.remove(INSTALL_OPEN_PENDING_KEY),
};
