import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PIXEL_GRIDS, PieceIcon } from '../components/ChessPieces';
import type { PieceType, PlayerColor } from '../game/types';
import { LOCALES } from '../i18n/types';
import {
  BOARD_SCALES,
  BOARD_THEMES,
  DEFAULT_BOARD_SCALE,
  DEFAULT_BOARD_THEME,
  DEFAULT_PIECE_STYLE,
  DEFAULT_UI_SCALE,
  PIECE_STYLES,
  THEME_COMBOS,
  UI_SCALES,
  getBoardScale,
  getBoardTheme,
  getPieceStyle,
  getUiScale,
  stepBoardScale,
  stepUiScale,
} from '../theme/themes';

const ALL_LOCALES = LOCALES.map((l) => l.code);
const PIECE_TYPES: readonly PieceType[] = ['p', 'r', 'n', 'b', 'q', 'k'];
const PLAYER_COLORS: readonly PlayerColor[] = ['w', 'b'];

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

  it('defines valid 16x16 pixel grids where pawn is shorter than king', () => {
    const validChars = new Set(['.', '#', 'F', 'H', 'S', 'A', 'C']);

    for (const type of PIECE_TYPES) {
      const grid = PIXEL_GRIDS[type];
      expect(grid.length).toBe(16);
      for (const row of grid) {
        expect(row.length).toBe(16);
        for (const ch of row) {
          expect(validChars.has(ch)).toBe(true);
        }
      }
    }

    const firstSolidRow = (type: PieceType) =>
      PIXEL_GRIDS[type].findIndex((row) => row.includes('#'));
    expect(firstSolidRow('p')).toBeGreaterThan(firstSolidRow('k'));
  });

  it('renders valid SVG markup for all 8 piece styles, 6 piece types, and both colors', () => {
    for (const style of PIECE_STYLES) {
      for (const type of PIECE_TYPES) {
        for (const color of PLAYER_COLORS) {
          const markup = renderToStaticMarkup(
            createElement(PieceIcon, {
              pieceStyle: style.id,
              type,
              color,
            })
          );
          expect(markup).toMatch(/^<svg[\s>]/);
          expect(markup).toMatch(/<(path|circle|rect|polygon)[\s/]/);
        }
      }
    }
  });

  it('defines valid UI and board scale presets with safe fallback and clamped stepping', () => {
    expect(UI_SCALES.length).toBe(4);
    expect(BOARD_SCALES.length).toBe(3);

    for (const preset of [...UI_SCALES, ...BOARD_SCALES]) {
      expect(preset.factor).toBeGreaterThan(0.7);
      expect(preset.factor).toBeLessThan(1.3);
      for (const locale of ALL_LOCALES) {
        expect(preset.names[locale].trim().length).toBeGreaterThan(1);
      }
    }

    expect(getUiScale('unknown').id).toBe(DEFAULT_UI_SCALE);
    expect(getBoardScale('unknown').id).toBe(DEFAULT_BOARD_SCALE);

    expect(stepUiScale('compact', -1)).toBe('compact');
    expect(stepUiScale('compact', 1)).toBe('normal');
    expect(stepUiScale('xlarge', 1)).toBe('xlarge');
    expect(stepUiScale('xlarge', -1)).toBe('large');

    expect(stepBoardScale('compact', -1)).toBe('compact');
    expect(stepBoardScale('compact', 1)).toBe('normal');
    expect(stepBoardScale('large', 1)).toBe('large');
    expect(stepBoardScale('large', -1)).toBe('normal');
  });
});
