/** オーバーレイが使う DOM の ID とクラス名。CSS や早期スクリプトと揃える必要があるので勝手に変えない。 */

export const PORTAL_DOM = {
  bootCover: 'kcg-portal-boot-cover' /* 起動フラッシュ防止＋オーバーレイ下の固定背景 */,
  headThemeStyle: 'portal-theme-vars',
  overlayRoot: 'portal-overlay',
  overlayCss: 'portal-overlay-css',
  /** Home2 Mail ログイン画面でホスト側の重複 UI を隠す runtime CSS carrier */
  home2HostTweak: 'kcg-portal-home2-host-tweak',
} as const;

/** `#portal-overlay` に付与。Home2 Web Mail のとき（ホストのフォントを継承する CSS 用） */
export const HOME2_MAIL_OVERLAY_SURFACE_CLASS = 'p-surface-home2-mail' as const;

/** `#portal-overlay` に付与。`/Mail/*` でヘッダー帯のみのとき */
export const HOME2_MAIL_OVERLAY_HEADER_ONLY_CLASS = 'p-surface-home2-mail-header-only' as const;

/** portal.content: ブートカバーを外すまでの requestAnimationFrame 段階 */
export const PORTAL_BOOT_COVER_RAF_FRAMES = {
  withToast: 5,
  default: 3,
} as const;

/** King LMS 同期オーバーレイ DOM ID 群 */
export const KING_LMS_SYNC_DOM = {
  overlay: 'kcg-portal-ext-sync-overlay',
  loginHint: 'kcg-portal-ext-login-hint',
  style: 'kcg-portal-ext-sync-overlay-style',
  scrollLockClass: 'kcg-portal-ext-scroll-locked',
} as const;

/** 拡張の画面を出しているページの html と body に付けるクラス */
export const PORTAL_SURFACE_CLASS = 'kcg-portal-surface' as const;

/** キャンパスプラン（Campus Plan）の画面を出しているとき、オーバーレイに付けるクラス */
export const CPLAN_SURFACE_CLASS = 'p-surface-cplan' as const;

/** adoptedStyleSheets フォールバック style ノード ID */
export const RUNTIME_CSS_FALLBACK_ID = 'kcg-portal-runtime-css' as const;

/** Cplan runtime style キー */
export const CPLAN_RUNTIME_STYLE_KEY = 'portal-cplan-runtime' as const;

/**
 * 学校のサイトが出す文言のうち、拡張が見分けに使うもの（画面に出す文言ではない）。
 * サイトの文言が変わったら、ここだけを合わせる。
 */
export const PORTAL_HOST_TEXT = {
  /** アンケートの一覧の `existsAnswer` で、まだ答えていないもの */
  surveyUnanswered: '未回答',
  /** ショートカットの「学生出欠登録」の見出し */
  attendanceLinkTitle: '学生出欠登録',
  /** Web メール（home2）のメニューのうち、拡張では出さない項目 */
  home2NavHidden: ['実験中', 'KCG WebMail'],
  /** Web メール（home2）のメニューの「ホーム」 */
  home2NavHome: 'ホーム',
  /** Web メール（home2）のメニューの「キャンパスプランポータル」 */
  home2NavPortal: 'キャンパスプランポータル',
} as const;

/**
 * 学生ポータルの元のページのうち、拡張が読む要素（id とセレクター）。
 * 本物を読むところとデモで書き換えるところが、同じものを指すようにここだけに書く。
 */
export const PORTAL_HOST_DOM = {
  /** 前回ログインの日時（id） */
  lastLoginId: 'lastLoginDt',
  /** お知らせへの返信を使えるか（ホームの隠し項目の id。値が 1 なら使える） */
  canAccessNewsReplyId: 'canAccessNewsReply',
  /** お知らせ一覧の「返信」のタブ（id。返信を使える人にだけ出る） */
  newsReplyTabId: 'viewreply',
  /** 利用者区分（ホームの隠し項目の id） */
  uKbnId: 'uKbn',
  /** 利用者 ID（id） */
  userIdId: 'userId',
  /** ヘッダーの氏名（プロフィールへのリンク） */
  profileLink: 'span.profile a',
  /** ヘッダーのログアウト */
  logoffItem: 'li.logoff',
  /** お知らせ一覧の絞り込みの選択肢のリスト */
  newsFilterList: 'ul.checkList',
} as const;
