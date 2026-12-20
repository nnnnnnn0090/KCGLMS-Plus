/** ページ（MAIN ワールド）と拡張のあいだでやり取りする postMessage の種別。 */

export const MSG = {
  kinoMessage: 'portalThemePortalKinoMessageCaptured',
  kogiCalendar: 'portalThemeKogiCalendarCaptured',
  hoshuCalendar: 'portalThemeHoshuCalendarCaptured',
  campusCalendar: 'portalThemeCampusCalendarCaptured',
  teikishikenCalendar: 'portalThemeTeikishikenCalendarCaptured',
  holidayCalendar: 'portalThemeHolidayCalendarCaptured',
  sonotaCalendar: 'portalThemeSonotaCalendarCaptured',
  kyukoInfo: 'portalThemeKyukoInfoCaptured',
  hokoInfo: 'portalThemeHokoInfoCaptured',
  kyoshitsuChange: 'portalThemeKyoshitsuChangeInfoCaptured',
  questionnaireInfo: 'portalThemeQuestionnaireInfoCaptured',
  deliveredNewsDetail: 'portalThemeDeliveredNewsDetailCaptured',
  deliveredNews: 'portalThemeDeliveredNewsCaptured',
  newTopics: 'portalThemeNewTopicsCaptured',
  kogiNews: 'portalThemeKogiNewsCaptured',
  newsImportantHome: 'portalThemeNewsImportantHomeCaptured',
  newsTopCountHome: 'portalThemeNewsTopCountHomeCaptured',
  newsHomeReplies: 'portalThemeNewsHomeRepliesCaptured',
  newsTopCountReplyable: 'portalThemeNewsTopCountReplyableCaptured',
  userHtmlLink: 'portalThemeUserHtmlLinkCaptured',
  userHtmlLinkMe: 'portalThemeUserHtmlLinkMeCaptured',
} as const;

/** {@link MSG} の値（ポータルの通信を捕まえたことを知らせるメッセージの種別） */
export type MsgType = (typeof MSG)[keyof typeof MSG];

/** ポータルの fetch フック（MAIN ワールド）と拡張の画面（ISOLATED ワールド）のあいだのメッセージ */
export const FETCH_HOOK = {
  /** postMessage の source（fetch フック由来） */
  source: 'portalThemeFetchObserver',
  /** キャプチャ済みメッセージの再送要求 */
  replayRequest: 'portalThemeReplayIntercepted',
  /** pageFetch 依頼 */
  pageFetch: 'portalThemePageFetchRequest',
  /** 認証付き API 呼び出し（GET/POST） */
  portalApiRequest: 'portalThemePortalApiRequest',
  /** 認証付き API 呼び出し（multipart/form-data。返信の送信に使う） */
  portalApiMultipartRequest: 'portalThemePortalApiMultipartRequest',
  /** portalApiRequest の応答 */
  portalApiResponse: 'portalThemePortalApiResponse',
  /** 学ポータル本体 `li.logoff` のログアウト（MAIN ワールドで実行） */
  logoffTrigger: 'portalThemeLogoffTrigger',
} as const;

/** King LMS のフック（MAIN ワールド）から同じタブの bridge へ送るメッセージ */
export const KING_LMS_HOOK = {
  source: 'portalThemeKingLmsHook',
  syncAbortType: 'portalThemeKingLmsSyncAbort',
  coursesPostType: 'portalThemeKingLmsCourses',
  assignmentDuePostType: 'portalThemeKingLmsAssignmentDue',
  assignmentProgressType: 'portalThemeKingLmsAssignmentProgress',
  messagesPostType: 'portalThemeKingLmsMessagesPost',
  messagesProgressType: 'portalThemeKingLmsMessagesProgress',
} as const;

/**
 * ポータルを開いたときの自動更新で、ポータル・King LMS のタブと background のあいだで送る
 * `runtime.sendMessage` の種別。
 */
export const KING_LMS_AUTO_SYNC = {
  /** ポータル → background: 必要なら裏のタブで取り込みを始める */
  start: 'portalThemeKingLmsAutoSyncStart',
  /** ポータル → background: 時間内に終わらなかったので裏のタブを閉じる */
  timeout: 'portalThemeKingLmsAutoSyncTimeout',
  /** King LMS のタブ → background: このタブは自動更新用か */
  whoami: 'portalThemeKingLmsAutoSyncWhoami',
  /** King LMS のタブ → background: 1 段階ぶんの取り込みが終わった（失敗を含む） */
  stepDone: 'portalThemeKingLmsAutoSyncStepDone',
  /** King LMS のタブ → background: ログインが必要なので取り込めない */
  abort: 'portalThemeKingLmsAutoSyncAbort',
} as const;

/** `window` で発火。`X-CPAuthorize` がキャプチャされたあと pageFetch ブリッジが待機解除する */
export const PORTAL_CP_AUTHORIZE_READY = 'portalCpAuthorizeReady' as const;
