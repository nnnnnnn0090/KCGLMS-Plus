/**
 * バージョン文字列（`8.3.0` など）の大小比較。
 */

/** `.` で区切った各部分を数として読む。`0-beta` のような部分は先頭の数字だけを見る */
function semverSegments(v: string): number[] {
  return v.split('.').map((part) => {
    const n = parseInt(String(part).replace(/^(\d+).*/, '$1'), 10);
    return Number.isFinite(n) ? n : 0;
  });
}

/** a が b より新しいか（数値の部分を左から比べる。足りない部分は 0 とみなす） */
export function semverGreater(a: string, b: string): boolean {
  const pa = semverSegments(a);
  const pb = semverSegments(b);
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return true;
    if (da < db) return false;
  }
  return false;
}
