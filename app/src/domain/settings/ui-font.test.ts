import { describe, expect, it } from 'vitest';
import {
  compactUiFont,
  DEFAULT_UI_FONT,
  expandUiFont,
  normalizeUiFont,
  PREVIOUS_DEFAULT_UI_FONT,
  UI_FONT_OPTIONS,
  UI_FONT_STACK,
  uiFontToKeepOnUpdate,
} from './ui-font';

describe('normalizeUiFont', () => {
  it('accepts known ids', () => {
    expect(normalizeUiFont('default')).toBe('default');
    expect(normalizeUiFont('zen-maru-gothic')).toBe('zen-maru-gothic');
    expect(normalizeUiFont('noto-sans-jp')).toBe('noto-sans-jp');
    expect(normalizeUiFont('ibm-plex-sans-jp')).toBe('ibm-plex-sans-jp');
  });

  it('falls back to default for invalid values', () => {
    expect(normalizeUiFont(undefined)).toBe(DEFAULT_UI_FONT);
    expect(normalizeUiFont(null)).toBe(DEFAULT_UI_FONT);
    expect(normalizeUiFont('')).toBe(DEFAULT_UI_FONT);
    expect(normalizeUiFont('comic-sans')).toBe(DEFAULT_UI_FONT);
  });

  it('exposes stacks and options for google fonts', () => {
    expect(UI_FONT_STACK.default).toContain('Inter');
    expect(UI_FONT_STACK['zen-maru-gothic']).toContain('Zen Maru Gothic');
    expect(UI_FONT_STACK['noto-sans-jp']).toContain('Noto Sans JP');
    expect(UI_FONT_OPTIONS.length).toBeGreaterThan(3);
  });
});

describe('compactUiFont / expandUiFont', () => {
  it('syncs every font explicitly and round-trips them', () => {
    // 既定は何度か変わっているので、どのフォントも省略せずに送る。
    expect(compactUiFont('default')).toBe('d');
    expect(expandUiFont('d')).toBe('default');
    expect(DEFAULT_UI_FONT).toBe('ibm-plex-sans-jp');
    expect(compactUiFont('mplus-rounded-1c')).toBe('r');
    expect(expandUiFont('r')).toBe('mplus-rounded-1c');
    expect(compactUiFont('zen-maru-gothic')).toBe('z');
    expect(compactUiFont('noto-sans-jp')).toBe('n');
    expect(expandUiFont('z')).toBe('zen-maru-gothic');
    expect(expandUiFont('n')).toBe('noto-sans-jp');
    expect(expandUiFont('noto-sans-jp')).toBe('noto-sans-jp');
    expect(expandUiFont('nope')).toBe(DEFAULT_UI_FONT);
  });
});

describe('uiFontToKeepOnUpdate', () => {
  it('keeps M PLUS for people who started before the default changed and never chose a font', () => {
    expect(
      uiFontToKeepOnUpdate({ storedFont: undefined, livedDefault: undefined, hasSyncLedger: true }),
    ).toBe(PREVIOUS_DEFAULT_UI_FONT);
    expect(PREVIOUS_DEFAULT_UI_FONT).toBe('mplus-rounded-1c');
  });

  it('leaves a font that was chosen alone', () => {
    expect(
      uiFontToKeepOnUpdate({
        storedFont: 'noto-sans-jp',
        livedDefault: undefined,
        hasSyncLedger: true,
      }),
    ).toBeNull();
  });

  it('leaves people who already started with the current default alone', () => {
    expect(
      uiFontToKeepOnUpdate({
        storedFont: undefined,
        livedDefault: DEFAULT_UI_FONT,
        hasSyncLedger: true,
      }),
    ).toBeNull();
  });

  it('keeps whatever default this device saw when the default changes again later', () => {
    expect(
      uiFontToKeepOnUpdate({
        storedFont: undefined,
        livedDefault: 'zen-maru-gothic',
        hasSyncLedger: true,
      }),
    ).toBe('zen-maru-gothic');
  });

  it('leaves people updating from 7.1 or earlier to the older migration', () => {
    expect(
      uiFontToKeepOnUpdate({
        storedFont: undefined,
        livedDefault: undefined,
        hasSyncLedger: false,
      }),
    ).toBeNull();
  });
});
