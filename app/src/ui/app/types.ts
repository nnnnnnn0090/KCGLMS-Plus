/**
 * `PortalApp` に渡す、どの画面を開いているか（学生ポータルか、Home2 の Web メールか）。
 */

import type { PortalRoute } from '../../domain/portal/router';
import type { Home2MailRoute } from '../../domain/home2/router';

/** どのサイトの上に描くか */
export type PortalSurface = 'portal' | 'home2-mail';

/** 描く画面（ポータルのページか、Web メールの画面） */
export type PortalAppRoute = PortalRoute | Home2MailRoute;
