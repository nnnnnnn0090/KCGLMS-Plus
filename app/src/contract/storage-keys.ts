/** `chrome.storage.local` のキーと background 用キー。保存済みデータと互換を保つため値は変えない。 */

export const SK = {
  hideProfileName: 'portalThemeHideProfileName',
  theme: 'portalThemeColorTheme',
  customThemes: 'portalThemeCustomThemes',
  /** 授業カレンダー「追加予定」のユーザー予定（マイリンク同期対象） */
  customCalEvents: 'portalThemeCustomCalEvents',
  /** 追加予定帯を折りたたんでいるか（未設定時は予定の有無で決める） */
  customCalBandCollapsed: 'portalThemeCustomCalBandCollapsed',
  showKogiCalMascot: 'portalThemeShowKogiCalMascot',
  showHomeCornerCharacter: 'portalThemeShowHomeCornerCharacter',
  /** ホームの King LMS 連携「課題」カレンダーを表示しない */
  hideAssignmentCalendar: 'portalThemeHideAssignmentCalendar',
  /** ホームの King LMS メッセージのパネルを表示しない */
  hideKingLmsMessages: 'portalThemeHideKingLmsMessages',
  /** ポータルを開いたとき、裏のタブで King LMS の課題を取り込む */
  autoSyncKingLmsAssignments: 'portalThemeAutoSyncKingLmsAssignments',
  /** ポータルを開いたとき、裏のタブで King LMS のメッセージを取り込む */
  autoSyncKingLmsMessages: 'portalThemeAutoSyncKingLmsMessages',
  kingLmsCourses: 'portalThemeKingLmsCourses',
  kingLmsAssignmentDue: 'portalThemeKingLmsAssignmentDue',
  kingLmsSyncPending: 'portalThemeKingLmsSyncPending',
  kingLmsSyncReturnUrl: 'portalThemeKingLmsSyncReturnUrl',
  kingLmsSyncAwaitCourse: 'portalThemeKingLmsSyncAwaitCourse',
  /** 設定パネルからのコース一覧再取得のとき true（戻りトーストを短くする） */
  kingLmsCourseSyncToastQuiet: 'portalThemeKingLmsCourseSyncToastQuiet',
  kingLmsAssignmentSyncPending: 'portalThemeKingLmsAssignmentSyncPending',
  kingLmsAssignmentSyncReturnUrl: 'portalThemeKingLmsAssignmentSyncReturnUrl',
  kingLmsAssignmentSyncAwaitCalendar: 'portalThemeKingLmsAssignmentSyncAwaitCalendar',
  /** King LMS のメッセージ（新しいものから最大 200 件。自分が送ったものも含む。端末ローカルのみ） */
  kingLmsMessages: 'portalThemeKingLmsMessages',
  kingLmsMessagesSyncPending: 'portalThemeKingLmsMessagesSyncPending',
  kingLmsMessagesSyncReturnUrl: 'portalThemeKingLmsMessagesSyncReturnUrl',
  /** 取得の途中でログイン画面に回されたとき true。ログイン後にメッセージのページで取得を続ける */
  kingLmsMessagesSyncAwaitPage: 'portalThemeKingLmsMessagesSyncAwaitPage',
  /** 裏のタブでの自動取り込みの進み具合（background が書く。端末ローカルのみ） */
  kingLmsAutoSyncRun: 'portalThemeKingLmsAutoSyncRun',
  /** 自動取り込みを最後に試した時刻（種類ごと。端末ローカルのみ） */
  kingLmsAutoSyncAttemptAt: 'portalThemeKingLmsAutoSyncAttemptAt',
  /** 課題同期でホームへ戻った直後、課題カレンダーへスクロールする（読み取り後に false に戻す） */
  portalScrollToAssignmentOnce: 'portalThemeScrollToAssignmentOnce',
  /** メッセージ同期でホームへ戻った直後、メッセージのパネルへスクロールする（読み取り後に false に戻す） */
  portalScrollToMessagesOnce: 'portalThemeScrollToMessagesOnce',
  shortcutConfig: 'portalThemeShortcutConfig',
  /** v2 オンボーディングを完了（またはスキップ）したら true */
  portalGuidedTourDone: 'portalThemePortalOnboardingV2Done',
  /** 初回の言語選択を完了したら true */
  portalLanguagePickerDone: 'portalThemePortalLanguagePickerDone',
  home2WebMailOverlay: 'portalThemeHome2WebMailOverlay',
  cplanOverlay: 'portalThemeCplanOverlay',
  /** カレンダーグリッドの週の左端: `monday` | `sunday` */
  calendarWeekStart: 'portalThemeCalendarWeekStart',
  /** 拡張 UI の表示言語 */
  language: 'portalThemeLanguage',
  /** 拡張 UI のフォント（`default` | `zen-maru-gothic` | …） */
  font: 'portalThemeUiFont',
  /**
   * この端末で既定のフォントとして使ってきたもの（端末ローカルのみ・マイリンク同期対象外）。
   * 既定のフォントを変えたとき、フォントを選んだことのない人の見た目を保つために使う。
   */
  uiFontDefaultSeen: 'portalThemeUiFontDefaultSeen',
  /**
   * マイリンク経由で設定を端末間同期するか。
   * 端末ローカルのみ（マイリンク同期対象外）。未設定時は false（最初のチュートリアルで選ぶ）。
   */
  syncViaMyLinks: 'portalThemeSyncViaMyLinks',
  /** 更新通知済みの拡張 manifest version（`readExtensionVersion()` と比較） */
  extensionVersionSeen: 'portalThemeExtensionVersionSeen',
  /**
   * 開発者からのお知らせを出す言語
   * （`ja` / `en` / `zh` / `zh_TW` / `ko` / `vi` / `ne` / `id` / `th`）
   */
  developerNoticeLang: 'portalThemeDeveloperNoticeLang',
  /** 利用者が折りたたんだ開発者お知らせの内容キー（内容が変わると、また開いて表示する） */
  developerNoticeCollapsed: 'portalThemeDeveloperNoticeCollapsed',
  /** 開発者アンケートの回答済み状態（`surveyId:revision` の配列） */
  developerSurveyAnswered: 'portalThemeDeveloperSurveyAnswered',
  /** 匿名ユーザー ID（マイリンク同期 JSON のみ。notice.json 等の識別用） */
  clientUserId: 'portalThemeClientUserId',
  /** 拡張の初回記録日時（ISO 8601） */
  clientInstallAt: 'portalThemeClientInstallAt',
  /** 拡張の最終バージョン更新日時（ISO 8601） */
  clientLastUpdatedAt: 'portalThemeClientLastUpdatedAt',
  /** ライフサイクル追跡用の最後に記録した manifest version */
  clientLastKnownVersion: 'portalThemeClientLastKnownVersion',
  /** 「みんなの活動」が学校公式サービスではないことへの初回同意 */
  communityDisclaimerAccepted: 'portalThemeCommunityDisclaimerAccepted',
  /** 端末ごとのハッシュ送信への同意。旧版の同意や同期結果だけでは送信しない。 */
  communityGateConsentV3: 'portalThemeCommunityGateConsentV3',
  /**
   * ツールバーのメニューで拡張機能をオフにしたら true（端末ローカルのみ・マイリンク同期対象外）。
   * 各ページは `localStorage` の写しで同期的に判定し、ここが変わったら写しを直して再読み込みする。
   */
  extensionUserDisabled: 'portalThemeExtensionUserDisabled',
  /**
   * 開発用ビルドだけ: ツールバーのメニューで「マスタースイッチに従わない」をオンにしたら true。
   * サーバー側の停止（`/extension-enabled`）を無視して動く。配布用ビルドでは読まない。
   * 各ページは `localStorage` の写しで同期的に判定し、ここが変わったら写しを直して再読み込みする。
   */
  devIgnoreMasterSwitch: 'portalThemeDevIgnoreMasterSwitch',
  /**
   * 開発用ビルドだけ: ツールバーのメニューで「デモデータを使う」をオンにしたら true。
   * ポータルの API の代わりに架空のデータを返す（見せる用・E2E 用）。配布用ビルドでは読まない。
   */
  devPortalDemoData: 'portalThemeDevPortalDemoData',
} as const;

/** background: 初回インストール後のポータル自動オープン待ち */
export const INSTALL_OPEN_PENDING_KEY = 'portalInstallOpenPending' as const;

/* ── 設定の同期が端末に残す状態。値を変えると、更新前の同期の記録を読めなくなる ── */

/** 項目ごとの変更時刻。キーは `portalThemeSyncStamp:` + storage キー */
export const PORTAL_SYNC_STAMP_KEY_PREFIX = 'portalThemeSyncStamp:' as const;
/** この端末（ブラウザプロファイル）の同期用 ID */
export const PORTAL_SYNC_DEVICE_KEY = 'portalThemeSyncDevice' as const;
/** 結び付いている同期スペースと、最後に同期した時点 */
export const PORTAL_SYNC_LEDGER_KEY = 'portalThemeSyncLedger' as const;
/** 同期前の自動バックアップ */
export const PORTAL_SYNC_BACKUPS_KEY = 'portalThemeSyncBackups' as const;
/** 旧実装の端末キャッシュ状態（移行後に削除） */
export const LEGACY_PORTAL_SYNC_CACHE_META_KEY = 'portalThemePortalSyncCacheMeta' as const;

/** ポータルの画面の種類（content script がどの画面を描くかの判定に使う） */
export const PAGE = {
  HOME: 'home',
  NEWS: 'news',
  DETAIL: 'detail',
  KYUKO: 'kyuko',
  SURVEY: 'survey',
} as const;

/** {@link PAGE} の値 */
export type PageType = (typeof PAGE)[keyof typeof PAGE];
