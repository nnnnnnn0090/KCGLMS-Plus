/// <reference types="vite/client" />

/** Vite がビルド時に埋め込む環境変数（`.env` / `.env.local` など。リポジトリには秘密を含めない） */
interface ImportMetaEnv {
  /** Discord 招待 URL（`app/.env.local` などで設定。リポジトリに含めない） */
  readonly VITE_PORTAL_DISCORD_INVITE_URL?: string;
  /** バグ報告・機能リクエスト用フォーム URL */
  readonly VITE_EXTENSION_FEEDBACK_FORM_URL?: string;
  /** マスコットイラスト制作者の表示名 */
  readonly VITE_MASCOT_ILLUSTRATOR_NAME?: string;
  /** マスコットイラスト制作者のプロフィール URL */
  readonly VITE_MASCOT_ILLUSTRATOR_URL?: string;
  /** 配布 zip（`npm run zip`）のみ `1`。dev zip / wxt dev では未設定。 */
  readonly VITE_PORTAL_DISTRIBUTION_BUILD?: '1';
  /**
   * テレメトリ署名・マイリンク同期 JSON 暗号化の鍵（Web の TELEMETRY_HMAC_SECRET と同一。
   * `app/.env.local` に設定）。bundle に埋め込まれるため秘密ではない
   */
  readonly VITE_EMBEDDED_CLIENT_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
