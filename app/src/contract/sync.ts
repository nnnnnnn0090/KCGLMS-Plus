/** King LMS との同期に使う URL ハッシュと SAML の URL。 */

export const SYNC_HASH = {
  courseDone: 'portal-king-lms-sync-ok',
  courseTimeout: 'portal-king-lms-sync-timeout',
  assignmentDone: 'portal-king-lms-assignment-sync-ok',
  assignmentTimeout: 'portal-king-lms-assignment-sync-timeout',
  assignmentError: 'portal-king-lms-assignment-sync-error',
  messagesDone: 'portal-king-lms-messages-sync-ok',
  messagesTimeout: 'portal-king-lms-messages-sync-timeout',
  messagesError: 'portal-king-lms-messages-sync-error',
} as const;

/** King LMS へ学内アカウントでログインする（SAML）入口のパス */
export const KING_LMS_SAML_LOGIN_PATH = '/auth-saml/saml/login' as const;
/** SAML ログインの入口で指定する King LMS 側のアプリ ID */
export const KING_LMS_SAML_APP_ID = '_4_1' as const;

/** King LMS のトップ */
export const KING_LMS_HOME_URL = 'https://king-lms.kcg.edu/ultra' as const;
/** コース一覧の同期で最後に開くページ */
export const KING_LMS_COURSE_SYNC_TARGET_URL = 'https://king-lms.kcg.edu/ultra/course' as const;
/** 課題の同期で最後に開くページ（カレンダー） */
export const KING_LMS_ASSIGNMENT_SYNC_TARGET_URL =
  'https://king-lms.kcg.edu/ultra/calendar' as const;

/** コース一覧の同期で開く URL（ログインを経てコース一覧へ移り、終わったらハッシュで知らせる） */
export const KING_LMS_COURSE_SYNC_URL =
  'https://king-lms.kcg.edu/auth-saml/saml/login?apId=_4_1&redirectUrl=https%3A%2F%2Fking-lms.kcg.edu%2Fultra%2Fcourse' as const;

/** 課題の同期で開く URL（ログインを経てカレンダーへ移る） */
export const KING_LMS_ASSIGNMENT_SYNC_URL =
  'https://king-lms.kcg.edu/auth-saml/saml/login?apId=_4_1&redirectUrl=https%3A%2F%2Fking-lms.kcg.edu%2Fultra%2Fcalendar' as const;

/** メッセージの同期で最後に開くページ */
export const KING_LMS_MESSAGES_SYNC_TARGET_URL = 'https://king-lms.kcg.edu/ultra/messages' as const;

/** メッセージの同期で開く URL（ログインを経てメッセージへ移る） */
export const KING_LMS_MESSAGES_SYNC_URL =
  'https://king-lms.kcg.edu/auth-saml/saml/login?apId=_4_1&redirectUrl=https%3A%2F%2Fking-lms.kcg.edu%2Fultra%2Fmessages' as const;
