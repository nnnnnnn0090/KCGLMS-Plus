/**
 * マスコットの絵の作者の表示。名前と URL はビルド時に `.env.local` から入れ、
 * どちらかがなければ作者の表示を出さない。
 */

/** 作者名 */
export const MASCOT_ILLUSTRATOR_NAME = import.meta.env.VITE_MASCOT_ILLUSTRATOR_NAME?.trim() ?? '';

/** 作者のページ */
export const MASCOT_ILLUSTRATOR_URL = import.meta.env.VITE_MASCOT_ILLUSTRATOR_URL?.trim() ?? '';
