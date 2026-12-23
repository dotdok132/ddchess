import type { Locale } from '../i18n/types';

export type BoardThemeId =
  | 'walnut'
  | 'tournament'
  | 'dota2'
  | 'anime'
  | 'cyberpunk'
  | 'minecraft'
  | 'ice'
  | 'lava'
  | 'marble'
  | 'gold';

export type PieceStyleId =
  | 'classic'
  | 'dota2'
  | 'anime'
  | 'pixel'
  | 'neon'
  | 'minimal'
  | 'wood'
  | 'medieval';

export interface BoardTheme {
  id: BoardThemeId;
  sqLight: string;
  sqDark: string;
  sqLightCoord: string;
  sqDarkCoord: string;
  sqLastMove: string;
  sqSelected: string;
  boardBorder: string;
  names: Record<Locale, string>;
}

export interface PieceStyle {
  id: PieceStyleId;
  names: Record<Locale, string>;
}

export interface ThemeCombo {
  id: string;
  boardTheme: BoardThemeId;
  pieceStyle: PieceStyleId;
  names: Record<Locale, string>;
}

export const DEFAULT_BOARD_THEME: BoardThemeId = 'walnut';
export const DEFAULT_PIECE_STYLE: PieceStyleId = 'classic';

export const BOARD_THEMES: readonly BoardTheme[] = [
  {
    id: 'walnut',
    sqLight: '#e8dcc4',
    sqDark: '#8c6244',
    sqLightCoord: '#7d5538',
    sqDarkCoord: '#e8dcc4',
    sqLastMove: 'rgba(218, 168, 62, 0.44)',
    sqSelected: 'rgba(200, 141, 61, 0.56)',
    boardBorder: '#463e35',
    names: {
      ru: 'Орех',
      uk: 'Горіх',
      en: 'Walnut',
      tok: 'kasi pimeja',
    },
  },
  {
    id: 'tournament',
    sqLight: '#eeeed2',
    sqDark: '#769656',
    sqLightCoord: '#5d7c40',
    sqDarkCoord: '#eeeed2',
    sqLastMove: 'rgba(246, 246, 105, 0.56)',
    sqSelected: 'rgba(186, 202, 68, 0.68)',
    boardBorder: '#4a5f37',
    names: {
      ru: 'Турнир',
      uk: 'Турнір',
      en: 'Tournament',
      tok: 'ma laso',
    },
  },
  {
    id: 'dota2',
    sqLight: '#6c8564',
    sqDark: '#312b33',
    sqLightCoord: '#252126',
    sqDarkCoord: '#b9ceb0',
    sqLastMove: 'rgba(229, 178, 66, 0.44)',
    sqSelected: 'rgba(232, 72, 60, 0.46)',
    boardBorder: '#7d3a2c',
    names: {
      ru: 'Dota 2',
      uk: 'Dota 2',
      en: 'Dota 2',
      tok: 'ma Dota 2',
    },
  },
  {
    id: 'anime',
    sqLight: '#fcecf3',
    sqDark: '#9e6896',
    sqLightCoord: '#7a4773',
    sqDarkCoord: '#fcecf3',
    sqLastMove: 'rgba(255, 198, 109, 0.5)',
    sqSelected: 'rgba(255, 118, 174, 0.52)',
    boardBorder: '#7a4f78',
    names: {
      ru: 'Сакура',
      uk: 'Сакура',
      en: 'Sakura',
      tok: 'kasi loje',
    },
  },
  {
    id: 'cyberpunk',
    sqLight: '#3b4f6e',
    sqDark: '#1b1d36',
    sqLightCoord: '#15192e',
    sqDarkCoord: '#7ee8ff',
    sqLastMove: 'rgba(72, 245, 255, 0.34)',
    sqSelected: 'rgba(255, 71, 194, 0.44)',
    boardBorder: '#2a7f96',
    names: {
      ru: 'Киберпанк',
      uk: 'Кіберпанк',
      en: 'Cyberpunk',
      tok: 'ilo suno',
    },
  },
  {
    id: 'minecraft',
    sqLight: '#a6c96a',
    sqDark: '#6b4d34',
    sqLightCoord: '#483423',
    sqDarkCoord: '#d8efad',
    sqLastMove: 'rgba(245, 224, 92, 0.5)',
    sqSelected: 'rgba(92, 204, 245, 0.48)',
    boardBorder: '#4c3827',
    names: {
      ru: 'Пиксель-луг',
      uk: 'Піксель-луг',
      en: 'Voxel Meadow',
      tok: 'ma leko',
    },
  },
  {
    id: 'ice',
    sqLight: '#dceaf6',
    sqDark: '#5b84ab',
    sqLightCoord: '#3c5e80',
    sqDarkCoord: '#eef6fc',
    sqLastMove: 'rgba(130, 214, 255, 0.52)',
    sqSelected: 'rgba(65, 174, 232, 0.55)',
    boardBorder: '#466a8c',
    names: {
      ru: 'Лёд',
      uk: 'Крига',
      en: 'Glacier',
      tok: 'ko lete',
    },
  },
  {
    id: 'lava',
    sqLight: '#b96945',
    sqDark: '#3f2222',
    sqLightCoord: '#2c1515',
    sqDarkCoord: '#f6bd98',
    sqLastMove: 'rgba(255, 186, 66, 0.48)',
    sqSelected: 'rgba(240, 88, 52, 0.5)',
    boardBorder: '#7a3324',
    names: {
      ru: 'Вулкан',
      uk: 'Вулкан',
      en: 'Volcanic',
      tok: 'ma seli',
    },
  },
  {
    id: 'marble',
    sqLight: '#eceef2',
    sqDark: '#67707e',
    sqLightCoord: '#474f5c',
    sqDarkCoord: '#eceef2',
    sqLastMove: 'rgba(218, 178, 76, 0.45)',
    sqSelected: 'rgba(104, 152, 214, 0.5)',
    boardBorder: '#4d5561',
    names: {
      ru: 'Мрамор',
      uk: 'Мармур',
      en: 'Marble',
      tok: 'kiwen walo',
    },
  },
  {
    id: 'gold',
    sqLight: '#e5d4a6',
    sqDark: '#685032',
    sqLightCoord: '#4b371e',
    sqDarkCoord: '#f1e4c0',
    sqLastMove: 'rgba(244, 198, 72, 0.52)',
    sqSelected: 'rgba(212, 146, 52, 0.56)',
    boardBorder: '#8d6d3b',
    names: {
      ru: 'Империя',
      uk: 'Імперія',
      en: 'Imperial Gold',
      tok: 'jelo mani',
    },
  },
];

export const PIECE_STYLES: readonly PieceStyle[] = [
  {
    id: 'classic',
    names: {
      ru: 'Классика',
      uk: 'Класика',
      en: 'Classic',
      tok: 'nasin majuna',
    },
  },
  {
    id: 'dota2',
    names: {
      ru: 'Dota 2',
      uk: 'Dota 2',
      en: 'Dota 2',
      tok: 'Dota 2',
    },
  },
  {
    id: 'anime',
    names: {
      ru: 'Аниме',
      uk: 'Аніме',
      en: 'Anime Chibi',
      tok: 'sitelen suwi',
    },
  },
  {
    id: 'pixel',
    names: {
      ru: '8-Бит Пиксели',
      uk: '8-Біт Пікселі',
      en: '8-Bit Pixel',
      tok: 'leko lili',
    },
  },
  {
    id: 'neon',
    names: {
      ru: 'Кибер-неон',
      uk: 'Кібер-неон',
      en: 'Cyber Neon',
      tok: 'suno laso',
    },
  },
  {
    id: 'minimal',
    names: {
      ru: 'Баухаус',
      uk: 'Баугауз',
      en: 'Bauhaus Flat',
      tok: 'pona lili',
    },
  },
  {
    id: 'wood',
    names: {
      ru: 'Резное дерево',
      uk: 'Різьблене дерево',
      en: 'Carved Wood',
      tok: 'kasi pali',
    },
  },
  {
    id: 'medieval',
    names: {
      ru: 'Рыцари',
      uk: 'Лицарі',
      en: 'Medieval',
      tok: 'jan utala',
    },
  },
];

export const THEME_COMBOS: readonly ThemeCombo[] = [
  {
    id: 'combo-classic',
    boardTheme: 'walnut',
    pieceStyle: 'classic',
    names: {
      ru: 'Классика',
      uk: 'Класика',
      en: 'Classic',
      tok: 'nasin majuna',
    },
  },
  {
    id: 'combo-dota2',
    boardTheme: 'dota2',
    pieceStyle: 'dota2',
    names: {
      ru: 'Dota 2',
      uk: 'Dota 2',
      en: 'Dota 2',
      tok: 'Dota 2',
    },
  },
  {
    id: 'combo-anime',
    boardTheme: 'anime',
    pieceStyle: 'anime',
    names: {
      ru: 'Аниме',
      uk: 'Аніме',
      en: 'Anime',
      tok: 'sitelen suwi',
    },
  },
  {
    id: 'combo-cyberpunk',
    boardTheme: 'cyberpunk',
    pieceStyle: 'neon',
    names: {
      ru: 'Киберпанк',
      uk: 'Кіберпанк',
      en: 'Cyberpunk',
      tok: 'ilo suno',
    },
  },
  {
    id: 'combo-pixel',
    boardTheme: 'minecraft',
    pieceStyle: 'pixel',
    names: {
      ru: '8-Бит',
      uk: '8-Біт',
      en: '8-Bit',
      tok: 'leko',
    },
  },
  {
    id: 'combo-knights',
    boardTheme: 'gold',
    pieceStyle: 'medieval',
    names: {
      ru: 'Рыцари',
      uk: 'Лицарі',
      en: 'Knights',
      tok: 'jan utala',
    },
  },
];

export function getBoardTheme(id: string): BoardTheme {
  return (
    BOARD_THEMES.find((t) => t.id === id) ??
    BOARD_THEMES[0]
  );
}

export function getPieceStyle(id: string): PieceStyle {
  return (
    PIECE_STYLES.find((s) => s.id === id) ??
    PIECE_STYLES[0]
  );
}


export type UiScaleId = 'compact' | 'normal' | 'large' | 'xlarge';
export type BoardScaleId = 'compact' | 'normal' | 'large';

export interface ScalePreset<T extends string> {
  id: T;
  factor: number;
  percentLabel: string;
  names: Record<Locale, string>;
}

export const DEFAULT_UI_SCALE: UiScaleId = 'normal';
export const DEFAULT_BOARD_SCALE: BoardScaleId = 'normal';

export const UI_SCALES: readonly ScalePreset<UiScaleId>[] = [
  {
    id: 'compact',
    factor: 0.88,
    percentLabel: '88%',
    names: {
      ru: 'Мельче',
      uk: 'Дрібніше',
      en: 'Compact',
      tok: 'lili',
    },
  },
  {
    id: 'normal',
    factor: 1,
    percentLabel: '100%',
    names: {
      ru: 'Норма',
      uk: 'Норма',
      en: 'Normal',
      tok: 'insa',
    },
  },
  {
    id: 'large',
    factor: 1.1,
    percentLabel: '110%',
    names: {
      ru: 'Крупнее',
      uk: 'Більше',
      en: 'Large',
      tok: 'suli',
    },
  },
  {
    id: 'xlarge',
    factor: 1.18,
    percentLabel: '118%',
    names: {
      ru: 'Макс.',
      uk: 'Макс.',
      en: 'XL',
      tok: 'suli mute',
    },
  },
];

export const BOARD_SCALES: readonly ScalePreset<BoardScaleId>[] = [
  {
    id: 'compact',
    factor: 0.86,
    percentLabel: '86%',
    names: {
      ru: 'Меньше',
      uk: 'Менша',
      en: 'Smaller',
      tok: 'lili',
    },
  },
  {
    id: 'normal',
    factor: 1,
    percentLabel: '100%',
    names: {
      ru: 'Норма',
      uk: 'Норма',
      en: 'Normal',
      tok: 'insa',
    },
  },
  {
    id: 'large',
    factor: 1.12,
    percentLabel: '112%',
    names: {
      ru: 'Больше',
      uk: 'Більша',
      en: 'Larger',
      tok: 'suli',
    },
  },
];

export function getUiScale(id: string): ScalePreset<UiScaleId> {
  return UI_SCALES.find((s) => s.id === id) ?? UI_SCALES[1];
}

export function getBoardScale(id: string): ScalePreset<BoardScaleId> {
  return BOARD_SCALES.find((s) => s.id === id) ?? BOARD_SCALES[1];
}

export function stepUiScale(id: UiScaleId, delta: -1 | 1): UiScaleId {
  const idx = Math.max(
    0,
    UI_SCALES.findIndex((s) => s.id === id)
  );
  const nextIdx = Math.max(0, Math.min(UI_SCALES.length - 1, idx + delta));
  return UI_SCALES[nextIdx].id;
}

export function stepBoardScale(id: BoardScaleId, delta: -1 | 1): BoardScaleId {
  const idx = Math.max(
    0,
    BOARD_SCALES.findIndex((s) => s.id === id)
  );
  const nextIdx = Math.max(0, Math.min(BOARD_SCALES.length - 1, idx + delta));
  return BOARD_SCALES[nextIdx].id;
}
