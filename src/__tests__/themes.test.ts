import { describe, expect, it } from 'vitest';
import { LOCALES } from '../i18n/types';
import {
  BOARD_THEMES,
  DEFAULT_BOARD_THEME,
  DEFAULT_PIECE_STYLE,
  PIECE_STYLES,
  THEME_COMBOS,
  getBoardTheme,
  getPieceStyle,
} from '../theme/themes';

const ALL_LOCALES = LOCALES.map((l) => l.code);

describe('board themes and piece styles', () => {
  it('defines 10 unique board themes with valid colors and all 4 locales', () => {
    expect(BOARD_THEMES.length).toBe(10);
    const ids = new Set<string>();

    for (const theme of BOARD_THEMES) {
      expect(ids.has(theme.id)).toBe(false);
      ids.add(theme.id);
      expect(theme.sqLight).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(theme.sqDark).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(theme.boardBorder).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(theme.sqLastMove.length).toBeGreaterThan(3);
      expect(theme.sqSelected.length).toBeGreaterThan(3);

      for (const locale of ALL_LOCALES) {
        expect(theme.names[locale].trim().length).toBeGreaterThan(1);
      }
    }
  });

  it('defines 8 unique piece styles with all 4 locales', () => {
    expect(PIECE_STYLES.length).toBe(8);
    const ids = new Set<string>();

    for (const style of PIECE_STYLES) {
      expect(ids.has(style.id)).toBe(false);
      ids.add(style.id);
      for (const locale of ALL_LOCALES) {
        expect(style.names[locale].trim().length).toBeGreaterThan(1);
      }
    }
  });

  it('links 6 theme combos to valid board themes and piece styles', () => {
    expect(THEME_COMBOS.length).toBe(6);
    const boardIds = new Set(BOARD_THEMES.map((t) => t.id));
    const pieceIds = new Set(PIECE_STYLES.map((s) => s.id));

    for (const combo of THEME_COMBOS) {
      expect(boardIds.has(combo.boardTheme)).toBe(true);
      expect(pieceIds.has(combo.pieceStyle)).toBe(true);
      for (const locale of ALL_LOCALES) {
        expect(combo.names[locale].trim().length).toBeGreaterThan(1);
      }
    }
  });

  it('falls back to default board theme and piece style on unknown IDs', () => {
    expect(getBoardTheme('unknown').id).toBe(DEFAULT_BOARD_THEME);
    expect(getPieceStyle('unknown').id).toBe(DEFAULT_PIECE_STYLE);
  });
});
