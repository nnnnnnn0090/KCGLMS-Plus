#!/usr/bin/env node
/**
 * 入室確認（gate）の鍵の元がリポジトリやビルドに混ざっていないかを調べる。
 *
 * 鍵の元（ポータルの警告文）や pv そのものはここにも書かない。照合に使うのは、
 * リポジトリの外に置いた `.gate-leak-guard.json` のハッシュだけ（見つけても中身は表示しない）。
 * 拡張機能・コミュニティサーバー・アプリの 3 リポジトリに同じものを置いている。
 *
 *   node check-gate-leak.mjs --staged         コミットしようとしている内容（pre-commit）
 *   node check-gate-leak.mjs --tracked        追跡中の全ファイル
 *   node check-gate-leak.mjs --dir <path>...  ビルド結果のフォルダや zip（見つからなければ失敗）
 *
 * 照合データの場所: 環境変数 GATE_LEAK_GUARD、なければこのリポジトリから上へ順に探す。
 * --staged / --tracked は照合データがない端末では警告だけ出して通す。--dir は失敗にする。
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const GUARD_FILE = '.gate-leak-guard.json';
const MAX_BYTES = 64 * 1024 * 1024;
const HEX64_RE = /(?<![0-9a-fA-F])[0-9a-fA-F]{64}(?![0-9a-fA-F])/g;

function sha256Hex(value) {
  return createHash('sha256').update(value).digest('hex');
}

function findGuardFile() {
  const fromEnv = process.env.GATE_LEAK_GUARD?.trim();
  if (fromEnv) return existsSync(fromEnv) ? fromEnv : null;
  let dir = dirname(fileURLToPath(import.meta.url));
  for (;;) {
    const candidate = join(dir, GUARD_FILE);
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function loadGuard(path) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  // 文: 最後の 1 文字と長さで候補を絞り、ハッシュで照合する
  const phrases = new Map();
  for (const phrase of data.phrases ?? []) {
    const byLength = phrases.get(phrase.end) ?? new Map();
    const hashes = byLength.get(phrase.length) ?? new Set();
    hashes.add(String(phrase.sha256).toLowerCase());
    byLength.set(phrase.length, hashes);
    phrases.set(phrase.end, byLength);
  }
  const tokens = new Set((data.tokens ?? []).map((token) => String(token).toLowerCase()));
  if (phrases.size === 0 && tokens.size === 0) throw new Error(`${path} に照合データがありません`);
  return { phrases, tokens };
}

/** ビルド結果でよく使われるエスケープを戻し、NFKC にして空白をすべて除く */
function normalize(text) {
  return text
    .replace(/\\u\{([0-9a-fA-F]{1,6})\}/g, (_, hex) => safeCodePoint(parseInt(hex, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#x([0-9a-fA-F]{1,6});/g, (_, hex) => safeCodePoint(parseInt(hex, 16)))
    .replace(/&#([0-9]{1,7});/g, (_, dec) => safeCodePoint(parseInt(dec, 10)))
    .normalize('NFKC')
    .replace(/\s+/gu, '');
}

function safeCodePoint(code) {
  try {
    return String.fromCodePoint(code);
  } catch {
    return '';
  }
}

/** 一致した種類だけを返す（中身は返さない） */
function scanText(text, guard) {
  const found = new Set();
  for (const match of text.matchAll(HEX64_RE)) {
    if (guard.tokens.has(sha256Hex(match[0].toLowerCase()))) found.add('鍵の値（pv など）');
  }
  if (guard.phrases.size > 0) {
    const chars = Array.from(normalize(text));
    for (let i = 0; i < chars.length; i++) {
      const byLength = guard.phrases.get(chars[i]);
      if (!byLength) continue;
      for (const [length, hashes] of byLength) {
        if (i + 1 < length) continue;
        if (hashes.has(sha256Hex(chars.slice(i + 1 - length, i + 1).join('')))) {
          found.add('鍵の元の文');
        }
      }
    }
  }
  return [...found];
}

function isBinary(buffer) {
  const head = buffer.subarray(0, Math.min(buffer.length, 8000));
  return head.includes(0);
}

function isAppleDouble(path) {
  return path.split(/[\\/]/).pop()?.startsWith('._') ?? false;
}

/** zip の中身を取り出す（store と deflate だけ。拡張機能の配布 zip はこれで足りる） */
function* zipEntries(buffer) {
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('zip として読めません');
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  for (let n = 0; n < count; n++) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) throw new Error('zip の目次が壊れています');
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.subarray(offset + 46, offset + 46 + nameLength).toString('utf8');
    offset += 46 + nameLength + extraLength + commentLength;
    if (name.endsWith('/')) continue;
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const raw = buffer.subarray(start, start + compressedSize);
    if (method === 0) yield { name, data: raw };
    else if (method === 8) yield { name, data: inflateRawSync(raw) };
    else throw new Error(`${name}: 対応していない圧縮方式 (${method})`);
  }
}

function scanBuffer(label, buffer, guard, report) {
  if (label.toLowerCase().endsWith('.zip')) {
    for (const entry of zipEntries(buffer))
      scanBuffer(`${label}!${entry.name}`, entry.data, guard, report);
    return;
  }
  if (buffer.length > MAX_BYTES || isBinary(buffer)) return;
  const kinds = scanText(buffer.toString('utf8'), guard);
  if (kinds.length > 0) report.push({ label, kinds });
}

function git(args, cwd) {
  return execFileSync('git', args, { cwd, maxBuffer: 256 * 1024 * 1024 });
}

function repoRoot() {
  return git(['rev-parse', '--show-toplevel'], process.cwd()).toString('utf8').trim();
}

function scanStaged(guard, report) {
  const root = repoRoot();
  const names = git(['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR'], root)
    .toString('utf8')
    .split('\0')
    .filter(Boolean);
  for (const name of names) {
    if (isAppleDouble(name)) continue;
    // 作業ツリーではなく、実際にコミットされる中身（index）を見る
    scanBuffer(name, git(['show', `:${name}`], root), guard, report);
  }
  return names.length;
}

function scanTracked(guard, report) {
  const root = repoRoot();
  const names = git(['ls-files', '-z'], root).toString('utf8').split('\0').filter(Boolean);
  let scanned = 0;
  for (const name of names) {
    if (isAppleDouble(name)) continue;
    const path = join(root, name);
    if (!existsSync(path) || !statSync(path).isFile()) continue;
    scanBuffer(name, readFileSync(path), guard, report);
    scanned++;
  }
  return scanned;
}

function* walk(path) {
  const stat = statSync(path);
  if (stat.isFile()) {
    yield path;
    return;
  }
  for (const entry of readdirSync(path)) yield* walk(join(path, entry));
}

function scanDirs(paths, guard, report) {
  let scanned = 0;
  for (const target of paths) {
    const base = resolve(target);
    if (!existsSync(base)) throw new Error(`${target} がありません`);
    for (const file of walk(base)) {
      if (isAppleDouble(file)) continue;
      scanBuffer(relative(process.cwd(), file) || file, readFileSync(file), guard, report);
      scanned++;
    }
  }
  return scanned;
}

function main() {
  const args = process.argv.slice(2);
  const mode = args[0];
  if (!['--staged', '--tracked', '--dir'].includes(mode) || (mode === '--dir' && args.length < 2)) {
    console.error('使い方: check-gate-leak.mjs --staged | --tracked | --dir <path>...');
    process.exit(2);
  }
  const guardPath = findGuardFile();
  if (!guardPath) {
    const message =
      `[gate-leak] 照合データ ${GUARD_FILE} が見つかりません（リポジトリの外に置くもの。` +
      'ほかの端末からコピーするか、GATE_LEAK_GUARD で場所を指定してください）';
    if (mode === '--dir') {
      console.error(`${message}。ビルドを確認できないので止めます。`);
      process.exit(1);
    }
    console.warn(`${message}。今回は確認しません。`);
    return;
  }
  const guard = loadGuard(guardPath);
  const report = [];
  const scanned =
    mode === '--staged'
      ? scanStaged(guard, report)
      : mode === '--tracked'
        ? scanTracked(guard, report)
        : scanDirs(args.slice(1), guard, report);
  if (report.length > 0) {
    console.error('[gate-leak] 入室確認の鍵に関わるものが混ざっています（中身は表示しません）:');
    for (const { label, kinds } of report) console.error(`  ${label}: ${kinds.join('、')}`);
    console.error('取り除いてからやり直してください。');
    process.exit(1);
  }
  if (mode !== '--staged') console.log(`[gate-leak] ${scanned} 件を確認しました。問題ありません。`);
}

main();
