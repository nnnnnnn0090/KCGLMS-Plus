#!/usr/bin/env node
/**
 * コミュニティとの境界（shared/community-boundary）の写しを、このリポジトリの中に置く。
 * CI や単独で clone した環境でもビルドできるように、写しはコミットする（コミュニティサーバーと同じ）。
 *
 *   node scripts/sync-community-boundary.mjs          親フォルダ（モノレポ配置）の元からコピーする
 *   node scripts/sync-community-boundary.mjs --check  元と写しが同じか確かめる（元がなければ何もしない）
 */

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
const source = path.resolve(repoRoot, '../shared/community-boundary');
const dest = path.join(repoRoot, 'shared/community-boundary');

/** macOS が外付けドライブに作る `._*` は除く */
function listFiles(dir) {
  return readdirSync(dir)
    .filter((name) => !name.startsWith('._') && !name.startsWith('.'))
    .sort();
}

function differences() {
  const sourceFiles = listFiles(source);
  const destFiles = existsSync(dest) ? listFiles(dest) : [];
  const names = [...new Set([...sourceFiles, ...destFiles])].sort();
  return names.filter((name) => {
    const a = path.join(source, name);
    const b = path.join(dest, name);
    if (!existsSync(a) || !existsSync(b)) return true;
    return !readFileSync(a).equals(readFileSync(b));
  });
}

const check = process.argv.includes('--check');

if (!existsSync(source)) {
  if (!existsSync(dest)) {
    console.error(
      'shared/community-boundary がありません（コミットするか、モノレポ配置で同期してください）',
    );
    process.exit(1);
  }
  if (!check)
    console.log('元の shared/community-boundary がないので、コミット済みの写しを使います');
  process.exit(0);
}

const diff = differences();
if (check) {
  if (diff.length > 0) {
    console.error(
      `shared/community-boundary が元と違います: ${diff.join(', ')}\n` +
        'npm run sync:boundary（app で実行）で写しを更新してください',
    );
    process.exit(1);
  }
  process.exit(0);
}

mkdirSync(dest, { recursive: true });
for (const name of listFiles(dest)) {
  if (!existsSync(path.join(source, name))) rmSync(path.join(dest, name));
}
for (const name of listFiles(source)) copyFileSync(path.join(source, name), path.join(dest, name));
console.log(diff.length > 0 ? `更新しました: ${diff.join(', ')}` : '変更はありません');
