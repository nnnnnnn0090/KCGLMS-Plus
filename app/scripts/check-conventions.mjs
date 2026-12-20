#!/usr/bin/env node
/**
 * コードの決まりごとのうち、機械で判定できるものを src 全体で調べる（lint・depcruise で見ないもの）。
 *
 *   node scripts/check-conventions.mjs        見つかったものを全部出し、1 件でもあれば失敗にする
 *
 * 調べること:
 *   header       各ファイルの先頭に、何のファイルかを書いた説明コメント（`/** … *\/`）がある
 *   comment-ja   コメントは日本語で書く（英語だけのコメントがない）
 *   comment-path コメントに書いたファイルの名前が、本当にある
 *   export       export した値が、ほかのファイル（テストを含む）から使われている
 *   css-class    CSS の `.p-…` のクラスが、コードのどこかで使われている
 *   css-dup      1 つの CSS ファイルの中で、同じセレクタの規則を 2 回書いていない
 *   css-color    CSS の色はテーマの変数（`var(--p-…)`）を使い、色の値を直接書かない
 *                （影や暗幕の黒、白の文字など、テーマによらない無彩色はよい）
 *   i18n-key     翻訳（ja）のキーが、コードのどこかで使われている
 *   ui-text      ui の画面の文言を直接書かず、翻訳を通す（日本語の文字列を ui に書かない）
 *   license      ライセンスの一覧の URL の版が、入っているライブラリの版と同じ
 *
 * 決まりに合わない理由があるものは、下の ALLOW に理由と一緒に書く。
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(APP, 'src');

/** 決まりに合わなくてよいもの（検査名 → 対象 → 理由） */
const ALLOW = {
  export: {
    // contract は拡張・コミュニティサーバー・アプリの約束ごと。ほかのリポジトリだけが使う値もある
    'src/contract/': 'ほかのリポジトリと共有する約束ごと',
  },
  'css-color': {
    'src/styles/overlay/15-cplan.css':
      'キャンパスプランの画面は、テーマによらない固定の配色（theme-css の CPLAN_SURFACE_BG と同じ考え）',
  },
  'comment-path': {
    // ファイルの名前ではなく、ほかの場所にあるもの
    'notice.json':
      '配布サイトの URL（kcg-portal-redesign-project-web の app/notice.json/route.ts）',
    'changelog.json': '配布サイトの URL',
    'lib/contract/telemetry-auth.ts': 'kcg-portal-redesign-project-web のファイル',
  },
  'ui-text': {
    'src/ui/cplan/':
      'キャンパスプランの画面は、元のサイトの言語（日本語・英語）に合わせて元のサイトの文言で描き直す',
  },
};

const JA = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー（）「」、。・]/u;

// ─── ファイル ───────────────────────────────────────────────────────────

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const rel = (p) => relative(APP, p).split('\\').join('/');
const files = walk(SRC).map((p) => ({ path: rel(p), text: readFileSync(p, 'utf8') }));
const isCode = (f) => /\.(ts|tsx)$/.test(f.path) && !f.path.endsWith('.d.ts');
const isTest = (f) => /\.test\.(ts|tsx)$/.test(f.path) || f.path.startsWith('src/test-support/');
const isLocale = (f) => f.path.startsWith('src/domain/i18n/locales/');
const code = files.filter(isCode);
const prodCode = code.filter((f) => !isTest(f));
const css = files.filter((f) => f.path.endsWith('.css'));

const findings = [];
const report = (check, where, what) => findings.push({ check, where, what });
const allowed = (check, path) =>
  Object.keys(ALLOW[check] ?? {}).some((prefix) => path.startsWith(prefix));

function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

// ─── header: 先頭の説明コメント ─────────────────────────────────────────

for (const f of prodCode) {
  if (!f.text.trimStart().startsWith('/**')) report('header', f.path, '先頭に説明コメントがない');
}

// ─── comment-ja: 日本語のコメント ────────────────────────────────────────

/** コメントの本文（`//` と `/* *\/` の中身）を、行ごとに取り出す */
function commentLines(text) {
  const out = [];
  const re = /\/\*[\s\S]*?\*\/|(?<![:'"`\\])\/\/[^\n]*/g;
  for (const m of text.matchAll(re)) {
    const body = m[0]
      .replace(/^\/\*\*?|\*\/$|^\/\//g, '')
      .split('\n')
      .map((l) => l.replace(/^\s*\*\s?/, '').trim());
    body.forEach((l, i) => out.push({ line: lineOf(text, m.index) + i, body: l }));
  }
  return out;
}

for (const f of code) {
  for (const { line, body } of commentLines(f.text)) {
    if (!body || JA.test(body)) continue;
    // 指示・URL・記号・コードの断片だけの行は文章ではない
    if (/^(eslint|@ts-|@vitest|prettier|@see|@link|https?:\/\/)/.test(body)) continue;
    if (!/[a-z]{3,}\s+[a-z]{2,}\s+[a-z]{2,}/i.test(body)) continue;
    if (/[;{}=]|=>|\(\)/.test(body)) continue;
    report('comment-ja', `${f.path}:${line}`, body.slice(0, 80));
  }
}

// ─── comment-path: コメントに書いたファイル ───────────────────────────────

/** リポジトリ（拡張・golden・e2e など）にあるファイルの名前 */
const REPO = join(APP, '..');
const knownNames = new Set();
const knownPaths = new Set();
(function collect(dir) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.') && name !== '.github') continue;
    if (['node_modules', '.output', '.wxt', 'artifacts', 'dist'].includes(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) collect(p);
    else {
      knownNames.add(name);
      knownPaths.add(relative(REPO, p).split('\\').join('/'));
    }
  }
})(REPO);

const CSS_COMMENT = /\/\*[\s\S]*?\*\//g;
for (const f of [...prodCode, ...css]) {
  const comments = f.path.endsWith('.css')
    ? [...f.text.matchAll(CSS_COMMENT)].map((m) => ({ line: lineOf(f.text, m.index), body: m[0] }))
    : commentLines(f.text);
  for (const { line, body } of comments) {
    for (const m of body.matchAll(
      /(?<![\w@/.-])((?:[\w.-]+\/)*[\w.-]+\.(?:tsx?|css|mjs|cjs|json|md|yml))\b/g,
    )) {
      const ref = m[1];
      const name = ref.split('/').pop();
      if (ref in ALLOW['comment-path']) continue;
      if (!knownNames.has(name)) {
        report('comment-path', `${f.path}:${line}`, `${ref} がない`);
        continue;
      }
      // 場所まで書いてあるなら、その場所にあること（どこかの下にあればよい）
      if (ref.includes('/') && ![...knownPaths].some((k) => k.endsWith(ref))) {
        report('comment-path', `${f.path}:${line}`, `${ref} の場所が違う`);
      }
    }
  }
}

// ─── export: 使われていない値の export ───────────────────────────────────

const allCodeText = code.map((f) => ({ path: f.path, text: f.text }));
const e2eAndScripts = [...walk(join(APP, 'e2e')), ...walk(join(APP, 'scripts'))]
  .filter((p) => /\.(ts|mjs)$/.test(p))
  .map((p) => ({ path: rel(p), text: readFileSync(p, 'utf8') }));

for (const f of prodCode) {
  if (allowed('export', f.path)) continue;
  for (const m of f.text.matchAll(
    /^export (?:async )?(?:function\*?|const|let|class) ([A-Za-z0-9_$]+)/gm,
  )) {
    const name = m[1];
    const re = new RegExp(`\\b${name.replace('$', '\\$')}\\b`);
    const used = [...allCodeText, ...e2eAndScripts].some(
      (o) => o.path !== f.path && re.test(o.text),
    );
    if (!used)
      report('export', `${f.path}:${lineOf(f.text, m.index)}`, `${name} はほかから使われていない`);
  }
}

// ─── css-class / css-dup / css-color ─────────────────────────────────────

const codeBlob = prodCode.map((f) => f.text).join('\n');
/** `p-foo-${x}` のように組み立てるクラスの先頭部分 */
const builtPrefixes = [...codeBlob.matchAll(/(p-[a-z0-9-]+-)\$\{/g)].map((m) => m[1]);

/** 無彩色に近い色か（白・黒と、そのかすかな色味。影・暗幕・白抜きの文字に使う） */
function isNeutralColor(c) {
  let rgb;
  const hex = c.match(/^#([0-9a-f]{3,8})$/i)?.[1];
  if (hex) {
    const full =
      hex.length <= 4 ? [...hex.slice(0, 3)].map((x) => x + x).join('') : hex.slice(0, 6);
    rgb = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  } else {
    rgb = (c.match(/\d+(?:\.\d+)?/g) ?? []).slice(0, 3).map(Number);
  }
  if (rgb.length < 3) return false;
  const spread = Math.max(...rgb) - Math.min(...rgb);
  const dark = Math.max(...rgb) <= 24;
  return spread <= 12 && (dark || Math.min(...rgb) >= 240);
}

function stripCssComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
}

for (const f of css) {
  const text = stripCssComments(f.text);
  const classes = new Set([...text.matchAll(/\.(p-[a-z0-9-]+)/g)].map((m) => m[1]));
  for (const c of classes) {
    if (codeBlob.includes(c)) continue;
    if (builtPrefixes.some((p) => c.startsWith(p))) continue;
    report('css-class', f.path, `.${c} はコードで使われていない`);
  }

  // 同じ入れ子（@media など）の中で、同じセレクタの規則を 2 回書いていないか
  const seen = new Map();
  const stack = [];
  let buf = '';
  let pos = 0;
  for (const ch of text) {
    pos += 1;
    if (ch === '{') {
      const sel = buf.replace(/\s+/g, ' ').trim();
      stack.push(sel);
      buf = '';
    } else if (ch === '}') {
      const sel = stack.pop();
      if (sel && !sel.startsWith('@') && !/^(from|to|\d+%)/.test(sel)) {
        const key = `${stack.join(' / ')} :: ${sel}`;
        const line = lineOf(text, pos);
        if (seen.has(key)) {
          report(
            'css-dup',
            `${f.path}:${line}`,
            `${sel.slice(0, 70)}（${seen.get(key)} 行目と同じ）`,
          );
        } else seen.set(key, line);
      }
      buf = '';
    } else buf += ch;
  }

  if (allowed('css-color', f.path)) continue;
  text.split('\n').forEach((line, i) => {
    if (/^\s*--[a-z0-9-]+\s*:/.test(line)) return; // 変数の定義
    const noVar = line.replace(/var\([^()]*(?:\([^()]*\)[^()]*)*\)/g, '');
    const colors = [...noVar.matchAll(/#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\([^)]*\)/g)].map(
      (m) => m[0],
    );
    if (colors.some((c) => !isNeutralColor(c))) {
      report('css-color', `${f.path}:${i + 1}`, line.trim().slice(0, 80));
    }
  });
}

// ─── i18n-key: 使われていない翻訳 ────────────────────────────────────────

const ja = files.find((f) => f.path === 'src/domain/i18n/locales/ja.ts');
const nonLocaleBlob = prodCode
  .filter((f) => !isLocale(f))
  .map((f) => f.text)
  .join('\n');
if (ja) {
  const keys = new Set([...ja.text.matchAll(/^\s+([A-Za-z0-9_]+)\s*[:(]/gm)].map((m) => m[1]));
  for (const k of keys) {
    const re = new RegExp(`\\.${k}\\b|\\[['"]${k}['"]\\]|['"]${k}['"]`);
    if (!re.test(nonLocaleBlob))
      report('i18n-key', 'src/domain/i18n/locales/ja.ts', `${k} は使われていない`);
  }
}

// ─── ui-text: ui に書いた日本語の文字列 ───────────────────────────────────

for (const f of prodCode.filter((f) => f.path.startsWith('src/ui/'))) {
  const text = f.text.replace(/\/\*[\s\S]*?\*\/|(?<![:'"`\\])\/\/[^\n]*/g, (c) =>
    c.replace(/[^\n]/g, ' '),
  );
  if (allowed('ui-text', f.path)) continue;
  const re = /'[^'\n]*'|"[^"\n]*"|`[^`]*`|>([^<>{}\n]+)</g;
  for (const m of text.matchAll(re)) {
    // 開発者向けのエラー（使い方の誤り）は画面に出ない
    if (/new Error\(\s*$/.test(text.slice(Math.max(0, m.index - 40), m.index))) continue;
    const s = m[1] ?? m[0];
    if (JA.test(s)) report('ui-text', `${f.path}:${lineOf(text, m.index)}`, s.trim().slice(0, 60));
  }
}

// ─── license: ライセンスの一覧の版 ──────────────────────────────────────

/** ライセンスの一覧の名前 → npm のパッケージ名 */
const LICENSE_PACKAGES = {
  DOMPurify: 'dompurify',
  marked: 'marked',
  React: 'react',
  'React DOM': 'react-dom',
};
const licenses = files.find((f) => f.path === 'src/ui/settings/SettingsLicensesModal.tsx');
if (licenses) {
  for (const [name, pkg] of Object.entries(LICENSE_PACKAGES)) {
    const m = licenses.text.match(
      new RegExp(`name: '${name}',[\\s\\S]*?url: '[^']*/blob/v?(\\d+\\.\\d+\\.\\d+)/`),
    );
    const installed = JSON.parse(
      readFileSync(join(APP, 'node_modules', pkg, 'package.json'), 'utf8'),
    ).version;
    if (!m) report('license', licenses.path, `${name} の URL に版が見つからない`);
    else if (m[1] !== installed) {
      report('license', licenses.path, `${name} の URL は ${m[1]}、入っているのは ${installed}`);
    }
  }
}

// ─── 結果 ──────────────────────────────────────────────────────────────

const byCheck = new Map();
for (const x of findings) {
  if (!byCheck.has(x.check)) byCheck.set(x.check, []);
  byCheck.get(x.check).push(x);
}
for (const [check, list] of byCheck) {
  console.log(`\n[${check}] ${list.length} 件`);
  for (const x of list) console.log(`  ${x.where}  ${x.what}`);
}
if (findings.length === 0) {
  console.log('[conventions] 決まりに合わないものはありません。');
} else {
  console.error(`\n[conventions] ${findings.length} 件。直すか、理由があれば ALLOW に書く。`);
  process.exitCode = 1;
}
