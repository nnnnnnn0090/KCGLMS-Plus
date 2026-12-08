/**
 * 「みんなの活動」サーバーと共有する、学生であることの確認の決まり（送るヘッダー名と、ハッシュの材料の作り方）。
 *
 * 本体はリポジトリ直下の `shared/community-boundary` にあり、サーバーと同じものを使うためにここから再公開する。
 */

export {
  PORTAL_STUDENT_GATE_HEADER,
  extractPortalStudentGateMaterial,
  portalStudentGateHashMaterial,
} from '@community-boundary/gate';
