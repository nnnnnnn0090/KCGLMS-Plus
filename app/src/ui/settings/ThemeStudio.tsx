/**
 * 自作のテーマを作る・直す画面（テーマスタジオ）。
 * 色を変えるとすぐに画面へ反映し、保存せずに閉じたときは元のテーマへ戻す。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSettings } from '../context/settings';
import {
  THEME_TOKEN_KEYS,
  createCustomTheme,
  customThemeRef,
  editableTokens,
  isSafeThemeValue,
  parseCustomThemeCollection,
  resolveThemeTokens,
  type CustomTheme,
  type EditableThemeTokens,
} from '../../domain/themes/custom-themes';
import { THEMES } from '../../domain/themes/definitions';
import { syncPortalTheme, syncPortalThemeTokens } from '../../services/appearance/theme';
import { useI18n } from '../i18n';
import { DEFAULT_THEME } from '../../domain/themes/definitions';
import {
  STUDIO_TEXT,
  TOKEN_GROUPS,
  ThemeImportExport,
  ThemeTokenRow,
  useBackgroundScrollHandlers,
  useStudioKeyboard,
} from './ThemeStudioParts';

/** `ThemeStudio` に渡すもの。`theme` を渡すとそのテーマを直し、省くと `baseRef` のテーマをもとに新しく作る。 */
export interface ThemeStudioProps {
  theme?: CustomTheme;
  baseRef: string;
  onClose: () => void;
}

/** テーマスタジオ */
export function ThemeStudio({ theme, baseRef, onClose }: ThemeStudioProps) {
  const { language } = useI18n();
  const text = STUDIO_TEXT[language === 'ja' ? 'ja' : 'en'];
  const { settings, customThemes, saveCustomTheme, updateTheme } = useSettings();
  const originalRef = useRef(settings.theme);
  const baseTokens = useMemo(
    () =>
      theme
        ? resolveThemeTokens(customThemeRef(theme.id), customThemes)
        : resolveThemeTokens(baseRef, customThemes),
    [baseRef, customThemes, theme],
  );
  const initial = useMemo(() => editableTokens(baseTokens), [baseTokens]);
  const initialName = theme?.name ?? `${baseTokens.name} ${text.customSuffix}`;
  const [name, setName] = useState(initialName);
  const [tokens, setTokens] = useState<EditableThemeTokens>(initial);
  const [showImport, setShowImport] = useState(false);
  const [error, setError] = useState('');
  const [saveAsNew, setSaveAsNew] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const dirty =
    name !== initialName || THEME_TOKEN_KEYS.some((key) => tokens[key] !== initial[key]);

  const requestClose = useCallback(() => {
    if (dirty && !window.confirm(text.discardConfirm)) return;
    syncPortalTheme(originalRef.current, customThemes);
    onClose();
  }, [customThemes, dirty, text, onClose]);

  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>('input')?.focus();
  }, []);
  useEffect(() => {
    syncPortalThemeTokens({ name, ...tokens });
  }, [name, tokens]);
  useStudioKeyboard(panelRef, requestClose);
  const backgroundScroll = useBackgroundScrollHandlers(panelRef);

  const save = () => {
    if (!name.trim()) {
      setError(text.nameRequired);
      return;
    }
    if (THEME_TOKEN_KEYS.some((key) => !isSafeThemeValue(tokens[key]))) {
      setError(text.invalidColor);
      return;
    }
    const now = new Date().toISOString();
    const next =
      theme && !saveAsNew
        ? { ...theme, name: name.trim().slice(0, 50), tokens, updatedAt: now }
        : {
            ...createCustomTheme(name, THEMES[baseRef] ? baseRef : DEFAULT_THEME, {
              name,
              ...tokens,
            }),
            tokens,
          };
    saveCustomTheme(next);
    updateTheme(customThemeRef(next.id));
    syncPortalThemeTokens({ name: next.name, ...next.tokens });
    onClose();
  };
  const importJson = (raw: string) => {
    try {
      const parsed = parseCustomThemeCollection(JSON.parse(raw));
      const imported = parsed.themes[0];
      if (!imported) throw new Error('invalid');
      setName(imported.name);
      setTokens(imported.tokens);
      setSaveAsNew(true);
      setShowImport(false);
      setError('');
    } catch {
      setError(text.importCodeFailed);
    }
  };
  const importFile = async (file: File) => {
    try {
      importJson(await file.text());
    } catch {
      setError(text.importFileFailed);
    }
  };

  return createPortal(
    <div
      id="p-theme-studio-root"
      className="p-theme-studio-root"
      role="presentation"
      {...backgroundScroll}
    >
      <aside
        ref={panelRef}
        className="p-theme-studio"
        role="dialog"
        aria-modal="true"
        aria-labelledby="p-theme-studio-title"
      >
        <header className="p-theme-studio-head">
          <div>
            <span>{text.livePreview}</span>
            <h2 id="p-theme-studio-title">{text.title}</h2>
          </div>
          <button type="button" onClick={requestClose} aria-label={text.close}>
            ×
          </button>
        </header>
        <div className="p-theme-studio-scroll">
          <label className="p-theme-name-field">
            <span>{text.themeName}</span>
            <input value={name} maxLength={50} onChange={(e) => setName(e.target.value)} />
          </label>
          {TOKEN_GROUPS.map((group) => (
            <section className="p-theme-token-group" key={group.labelEn}>
              <h3>{language === 'ja' ? group.labelJa : group.labelEn}</h3>
              {group.keys.map((key) => (
                <ThemeTokenRow
                  key={key}
                  tokenKey={key}
                  tokens={tokens}
                  initial={initial}
                  setTokens={setTokens}
                  text={text}
                />
              ))}
            </section>
          ))}
          <ThemeImportExport
            theme={theme}
            exportable={theme ? { ...theme, name, tokens } : null}
            text={text}
            showImport={showImport}
            onToggleImport={() => setShowImport((v) => !v)}
            onImportJson={importJson}
            onImportFile={(file) => void importFile(file)}
          />
          {error ? (
            <p className="p-theme-studio-error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
        <footer className="p-theme-studio-footer">
          <button type="button" onClick={requestClose}>
            {text.cancel}
          </button>
          <button type="button" className="is-primary" onClick={save}>
            {text.save}
          </button>
        </footer>
      </aside>
    </div>,
    document.getElementById('portal-overlay') ?? document.body,
  );
}
