/**
 * JSON などから読んだ値が「ふつうのオブジェクト」かを確かめる型ガード。
 */

/** null でも配列でもないオブジェクトなら true */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
