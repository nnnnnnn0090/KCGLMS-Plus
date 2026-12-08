/**
 * テーマスタジオの部品（文言、色の行、読み込み・書き出し、キー操作とスクロール）。
 */

import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  CUSTOM_THEME_SCHEMA_VERSION,
  isSafeThemeValue,
  parseColor,
  type CustomTheme,
  type EditableThemeTokens,
} from '../../domain/themes/custom-themes';

/** テーマスタジオで色を並べる区分と、その中の色 */
export const TOKEN_GROUPS: {
  labelJa: string;
  labelEn: string;
  keys: (keyof EditableThemeTokens)[];
}[] = [
  { labelJa: '背景', labelEn: 'Backgrounds', keys: ['bg', 'bgSecondary', 'bgTertiary', 'bgHover'] },
  { labelJa: '境界線', labelEn: 'Borders', keys: ['border', 'borderLight', 'borderHover'] },
  {
    labelJa: '文字',
    labelEn: 'Text',
    keys: ['text', 'textMuted', 'textDim', 'textDimmer', 'textBright'],
  },
  {
    labelJa: 'アクセント',
    labelEn: 'Accent',
    keys: ['accent', 'onAccent', 'accentLight', 'accentBg', 'accentBorder'],
  },
  { labelJa: '警告・危険', labelEn: 'Danger', keys: ['danger', 'dangerHover'] },
  { labelJa: '影', labelEn: 'Shadows', keys: ['shadow', 'shadowStrong'] },
];

function hexForPicker(value: string): string {
  const rgb = parseColor(value);
  if (!rgb) return '#000000';
  return `#${[rgb.r, rgb.g, rgb.b]
    .map((n) =>
      Math.max(0, Math.min(255, Math.round(n)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** テーマを JSON のファイルとして保存させる */
export function downloadTheme(theme: CustomTheme): void {
  const blob = new Blob(
    [JSON.stringify({ schemaVersion: CUSTOM_THEME_SCHEMA_VERSION, themes: [theme] }, null, 2)],
    { type: 'application/json' },
  );
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${theme.name.replace(/[^\p{L}\p{N}_-]+/gu, '-') || 'custom-theme'}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** テーマスタジオの文言。日本語以外は英語を出す。 */
export const STUDIO_TEXT = {
  ja: {
    customSuffix: 'カスタム',
    discardConfirm: '保存していない変更を破棄しますか？',
    nameRequired: 'テーマ名を入力してください。',
    invalidColor: '使用できない色の値があります。',
    importCodeFailed: 'テーマコードを読み込めませんでした。',
    importFileFailed: 'テーマファイルを読み込めませんでした。',
    livePreview: '実画面でプレビュー中',
    title: '独自テーマを編集',
    close: '閉じる',
    themeName: 'テーマ名',
    reset: '戻す',
    importJson: 'JSONから読み込む',
    importCode: 'テーマコードを読み込む',
    exportJson: 'JSONを書き出す',
    copyCode: 'コードをコピー',
    import: '読み込む',
    cancel: 'キャンセル',
    save: '保存して使用',
  },
  en: {
    customSuffix: 'custom',
    discardConfirm: 'Discard unsaved changes?',
    nameRequired: 'Enter a theme name.',
    invalidColor: 'Some color values are invalid.',
    importCodeFailed: 'Could not read the theme code.',
    importFileFailed: 'Could not import the theme file.',
    livePreview: 'Live preview',
    title: 'Edit custom theme',
    close: 'Close',
    themeName: 'Theme name',
    reset: 'Reset',
    importJson: 'Import JSON',
    importCode: 'Import theme code',
    exportJson: 'Export JSON',
    copyCode: 'Copy code',
    import: 'Import',
    cancel: 'Cancel',
    save: 'Save and use',
  },
} as const;

type StudioText = (typeof STUDIO_TEXT)[keyof typeof STUDIO_TEXT];

/** Escape で閉じ、Tab のフォーカスをパネルの中で回す */
export function useStudioKeyboard(
  panelRef: RefObject<HTMLElement | null>,
  requestClose: () => void,
) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClose();
      if (event.key !== 'Tab' || !panelRef.current) return;
      const nodes = [
        ...panelRef.current.querySelectorAll<HTMLElement>('button,input,textarea'),
      ].filter((node) => !node.hasAttribute('disabled'));
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [panelRef, requestClose]);
}

/** パネルの外でのホイール・スワイプは、後ろのポータル画面のスクロールに回す（プレビューを見ながら調整するため） */
export function useBackgroundScrollHandlers(panelRef: RefObject<HTMLElement | null>) {
  const touchYRef = useRef<number | null>(null);
  const isInPanel = (target: EventTarget) => !!panelRef.current?.contains(target as Node);
  const scrollBackgroundBy = (deltaY: number) => {
    const scroller = document.querySelector<HTMLElement>('#portal-overlay .p-overlay-scroller');
    scroller?.scrollBy({ top: deltaY, left: 0, behavior: 'auto' });
  };
  return {
    onWheel: (event: React.WheelEvent) => {
      if (isInPanel(event.target)) return;
      event.preventDefault();
      scrollBackgroundBy(event.deltaY);
    },
    onTouchStart: (event: React.TouchEvent) => {
      if (isInPanel(event.target)) return;
      touchYRef.current = event.touches[0]?.clientY ?? null;
    },
    onTouchMove: (event: React.TouchEvent) => {
      if (isInPanel(event.target)) return;
      const currentY = event.touches[0]?.clientY;
      const previousY = touchYRef.current;
      if (currentY == null || previousY == null) return;
      event.preventDefault();
      scrollBackgroundBy(previousY - currentY);
      touchYRef.current = currentY;
    },
    onTouchEnd: () => {
      touchYRef.current = null;
    },
  };
}

type SetTokens = (update: (prev: EditableThemeTokens) => EditableThemeTokens) => void;

/** 色 1 つの行（色の選択と値の入力、初めの値に戻すボタン） */
export function ThemeTokenRow({
  tokenKey: key,
  tokens,
  initial,
  setTokens,
  text,
}: {
  tokenKey: keyof EditableThemeTokens;
  tokens: EditableThemeTokens;
  initial: EditableThemeTokens;
  setTokens: SetTokens;
  text: StudioText;
}) {
  const setValue = (value: string) => setTokens((prev) => ({ ...prev, [key]: value }));
  return (
    <div className="p-theme-token-row">
      <label>
        <span>{key}</span>
        <span className="p-theme-token-controls">
          <input
            type="color"
            value={hexForPicker(tokens[key])}
            aria-label={`${key} color`}
            onChange={(e) => setValue(e.target.value)}
          />
          <input
            value={tokens[key]}
            aria-invalid={!isSafeThemeValue(tokens[key])}
            onChange={(e) => setValue(e.target.value)}
            onBlur={() => {
              if (!isSafeThemeValue(tokens[key])) setValue(initial[key]);
            }}
          />
        </span>
      </label>
      <button
        type="button"
        disabled={tokens[key] === initial[key]}
        onClick={() => setValue(initial[key])}
      >
        {text.reset}
      </button>
    </div>
  );
}

/** テーマの読み込み（JSON の貼り付けかファイル）と書き出し */
export function ThemeImportExport({
  theme,
  exportable,
  text,
  showImport,
  onToggleImport,
  onImportJson,
  onImportFile,
}: {
  theme?: CustomTheme;
  /** 書き出す内容（編集中の名前と色を反映したもの） */
  exportable: CustomTheme | null;
  text: StudioText;
  showImport: boolean;
  onToggleImport: () => void;
  onImportJson: (raw: string) => void;
  onImportFile: (file: File) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [importCode, setImportCode] = useState('');
  return (
    <section className="p-theme-import-export">
      <button type="button" onClick={() => fileRef.current?.click()}>
        {text.importJson}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onImportFile(file);
          event.target.value = '';
        }}
      />
      <button type="button" onClick={onToggleImport}>
        {text.importCode}
      </button>
      {theme && exportable ? (
        <>
          <button type="button" onClick={() => downloadTheme(exportable)}>
            {text.exportJson}
          </button>
          <button
            type="button"
            onClick={() =>
              void navigator.clipboard?.writeText(
                JSON.stringify({ schemaVersion: 1, themes: [exportable] }),
              )
            }
          >
            {text.copyCode}
          </button>
        </>
      ) : null}
      {showImport ? (
        <div className="p-theme-import-code">
          <textarea
            value={importCode}
            onChange={(e) => setImportCode(e.target.value)}
            placeholder="{ ... }"
          />
          <button type="button" onClick={() => onImportJson(importCode)}>
            {text.import}
          </button>
        </div>
      ) : null}
    </section>
  );
}
