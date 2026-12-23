import type { Locale } from '../i18n/types';
import { DEFAULT_POSITION } from './chessHelpers';
import type { MoveRecord } from './types';

export interface OpeningEntry {
  eco: string;
  moves: string;
  names: {
    ru: string;
    uk: string;
    en: string;
  };
}

export const OPENING_BOOK: readonly OpeningEntry[] = [
  {
    eco: 'A00',
    moves: 'f4',
    names: { ru: 'Дебют Бёрда', uk: 'Дебют Берда', en: "Bird's Opening" },
  },
  {
    eco: 'A04',
    moves: 'Nf3',
    names: { ru: 'Дебют Рети', uk: 'Дебют Реті', en: 'Réti Opening' },
  },
  {
    eco: 'A06',
    moves: 'Nf3 d5',
    names: { ru: 'Дебют Рети', uk: 'Дебют Реті', en: 'Réti Opening' },
  },
  {
    eco: 'A07',
    moves: 'Nf3 d5 g3',
    names: {
      ru: 'Староиндийская атака',
      uk: 'Староіндійська атака',
      en: "King's Indian Attack",
    },
  },
  {
    eco: 'A10',
    moves: 'c4',
    names: {
      ru: 'Английское начало',
      uk: 'Англійський початок',
      en: 'English Opening',
    },
  },
  {
    eco: 'A20',
    moves: 'c4 e5',
    names: {
      ru: 'Английское начало: сицилианский вариант',
      uk: 'Англійський початок: сицилійський варіант',
      en: 'English Opening: Reversed Sicilian',
    },
  },
  {
    eco: 'A40',
    moves: 'd4',
    names: {
      ru: 'Дебют ферзевой пешки',
      uk: 'Дебют ферзевого пішака',
      en: "Queen's Pawn Opening",
    },
  },
  {
    eco: 'A45',
    moves: 'd4 Nf6 Bg5',
    names: {
      ru: 'Атака Тромповского',
      uk: 'Атака Тромповського',
      en: 'Trompowsky Attack',
    },
  },
  {
    eco: 'A46',
    moves: 'd4 Nf6 Nf3 e6',
    names: {
      ru: 'Индийская защита',
      uk: 'Індійський захист',
      en: 'Indian Defense',
    },
  },
  {
    eco: 'A60',
    moves: 'd4 Nf6 c4 c5 d5',
    names: {
      ru: 'Защита Бенони',
      uk: 'Захист Беноні',
      en: 'Benoni Defense',
    },
  },
  {
    eco: 'A80',
    moves: 'd4 f5',
    names: {
      ru: 'Голландская защита',
      uk: 'Голландський захист',
      en: 'Dutch Defense',
    },
  },
  {
    eco: 'B00',
    moves: 'e4',
    names: {
      ru: 'Дебют королевской пешки',
      uk: 'Дебют королівського пішака',
      en: "King's Pawn Opening",
    },
  },
  {
    eco: 'B01',
    moves: 'e4 d5',
    names: {
      ru: 'Скандинавская защита',
      uk: 'Скандинавський захист',
      en: 'Scandinavian Defense',
    },
  },
  {
    eco: 'B02',
    moves: 'e4 Nf6',
    names: {
      ru: 'Защита Алехина',
      uk: 'Захист Алехіна',
      en: "Alekhine's Defense",
    },
  },
  {
    eco: 'B06',
    moves: 'e4 g6',
    names: {
      ru: 'Современная защита',
      uk: 'Сучасний захист',
      en: 'Modern Defense',
    },
  },
  {
    eco: 'B07',
    moves: 'e4 d6 d4 Nf6 Nc3',
    names: {
      ru: 'Защита Пирца — Уфимцева',
      uk: 'Захист Пірца — Уфімцева',
      en: 'Pirc Defense',
    },
  },
  {
    eco: 'B10',
    moves: 'e4 c6',
    names: {
      ru: 'Защита Каро-Канн',
      uk: 'Захист Каро-Канн',
      en: 'Caro-Kann Defense',
    },
  },
  {
    eco: 'B12',
    moves: 'e4 c6 d4 d5 e5',
    names: {
      ru: 'Каро-Канн: закрытый вариант',
      uk: 'Каро-Канн: закритий варіант',
      en: 'Caro-Kann: Advance Variation',
    },
  },
  {
    eco: 'B13',
    moves: 'e4 c6 d4 d5 exd5 cxd5',
    names: {
      ru: 'Каро-Канн: разменный вариант',
      uk: 'Каро-Канн: розмінний варіант',
      en: 'Caro-Kann: Exchange Variation',
    },
  },
  {
    eco: 'B18',
    moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5',
    names: {
      ru: 'Каро-Канн: классический вариант',
      uk: 'Каро-Канн: класичний варіант',
      en: 'Caro-Kann: Classical Variation',
    },
  },
  {
    eco: 'B20',
    moves: 'e4 c5',
    names: {
      ru: 'Сицилианская защита',
      uk: 'Сицилійський захист',
      en: 'Sicilian Defense',
    },
  },
  {
    eco: 'B21',
    moves: 'e4 c5 d4 cxd4 c3',
    names: {
      ru: 'Сицилианская: гамбит Морра',
      uk: 'Сицилійський: гамбіт Морра',
      en: 'Sicilian: Smith-Morra Gambit',
    },
  },
  {
    eco: 'B22',
    moves: 'e4 c5 c3',
    names: {
      ru: 'Сицилианская: вариант Алапина',
      uk: 'Сицилійський: варіант Алапіна',
      en: 'Sicilian: Alapin Variation',
    },
  },
  {
    eco: 'B23',
    moves: 'e4 c5 Nc3',
    names: {
      ru: 'Сицилианская: закрытый вариант',
      uk: 'Сицилійський: закритий варіант',
      en: 'Sicilian: Closed Variation',
    },
  },
  {
    eco: 'B30',
    moves: 'e4 c5 Nf3 Nc6 Bb5',
    names: {
      ru: 'Сицилианская: вариант Россолимо',
      uk: 'Сицилійський: варіант Россолімо',
      en: 'Sicilian: Rossolimo Variation',
    },
  },
  {
    eco: 'B50',
    moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3',
    names: {
      ru: 'Сицилианская: открытый вариант',
      uk: 'Сицилійський: відкритий варіант',
      en: 'Sicilian: Open Variation',
    },
  },
  {
    eco: 'B70',
    moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6',
    names: {
      ru: 'Сицилианская: вариант дракона',
      uk: 'Сицилійський: варіант дракона',
      en: 'Sicilian: Dragon Variation',
    },
  },
  {
    eco: 'B90',
    moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6',
    names: {
      ru: 'Сицилианская: вариант Найдорфа',
      uk: 'Сицилійський: варіант Найдорфа',
      en: 'Sicilian: Najdorf Variation',
    },
  },
  {
    eco: 'C00',
    moves: 'e4 e6',
    names: {
      ru: 'Французская защита',
      uk: 'Французький захист',
      en: 'French Defense',
    },
  },
  {
    eco: 'C01',
    moves: 'e4 e6 d4 d5 exd5 exd5',
    names: {
      ru: 'Французская: разменный вариант',
      uk: 'Французький: розмінний варіант',
      en: 'French: Exchange Variation',
    },
  },
  {
    eco: 'C02',
    moves: 'e4 e6 d4 d5 e5',
    names: {
      ru: 'Французская: закрытый вариант',
      uk: 'Французький: закритий варіант',
      en: 'French: Advance Variation',
    },
  },
  {
    eco: 'C15',
    moves: 'e4 e6 d4 d5 Nc3 Bb4',
    names: {
      ru: 'Французская: вариант Винавера',
      uk: 'Французький: варіант Вінавера',
      en: 'French: Winawer Variation',
    },
  },
  {
    eco: 'C20',
    moves: 'e4 e5',
    names: {
      ru: 'Открытый дебют',
      uk: 'Відкритий дебют',
      en: "King's Pawn Game",
    },
  },
  {
    eco: 'C25',
    moves: 'e4 e5 Nc3',
    names: {
      ru: 'Венская партия',
      uk: 'Віденська партія',
      en: 'Vienna Game',
    },
  },
  {
    eco: 'C30',
    moves: 'e4 e5 f4',
    names: {
      ru: 'Королевский гамбит',
      uk: 'Королівський гамбіт',
      en: "King's Gambit",
    },
  },
  {
    eco: 'C41',
    moves: 'e4 e5 Nf3 d6',
    names: {
      ru: 'Защита Филидора',
      uk: 'Захист Філідора',
      en: 'Philidor Defense',
    },
  },
  {
    eco: 'C42',
    moves: 'e4 e5 Nf3 Nf6',
    names: {
      ru: 'Русская партия',
      uk: 'Російська партія',
      en: "Petrov's Defense",
    },
  },
  {
    eco: 'C44',
    moves: 'e4 e5 Nf3 Nc6 d4',
    names: {
      ru: 'Шотландская партия',
      uk: 'Шотландська партія',
      en: 'Scotch Game',
    },
  },
  {
    eco: 'C47',
    moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6',
    names: {
      ru: 'Дебют четырёх коней',
      uk: 'Дебют чотирьох коней',
      en: 'Four Knights Game',
    },
  },
  {
    eco: 'C50',
    moves: 'e4 e5 Nf3 Nc6 Bc4',
    names: {
      ru: 'Итальянская партия',
      uk: 'Італійська партія',
      en: 'Italian Game',
    },
  },
  {
    eco: 'C50',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5',
    names: {
      ru: 'Итальянская: тишайшая игра',
      uk: 'Італійська: тиха гра',
      en: 'Italian Game: Giuoco Piano',
    },
  },
  {
    eco: 'C55',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6',
    names: {
      ru: 'Защита двух коней',
      uk: 'Захист двох коней',
      en: 'Two Knights Defense',
    },
  },
  {
    eco: 'C57',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7',
    names: {
      ru: 'Атака жареной печёнки',
      uk: 'Атака смаженої печінки',
      en: 'Fried Liver Attack',
    },
  },
  {
    eco: 'C60',
    moves: 'e4 e5 Nf3 Nc6 Bb5',
    names: {
      ru: 'Испанская партия',
      uk: 'Іспанська партія',
      en: 'Ruy Lopez',
    },
  },
  {
    eco: 'C65',
    moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6',
    names: {
      ru: 'Испанская: берлинская защита',
      uk: 'Іспанська: берлінський захист',
      en: 'Ruy Lopez: Berlin Defense',
    },
  },
  {
    eco: 'C78',
    moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6',
    names: {
      ru: 'Испанская: защита Морфи',
      uk: 'Іспанська: захист Морфі',
      en: 'Ruy Lopez: Morphy Defense',
    },
  },
  {
    eco: 'D00',
    moves: 'd4 d5',
    names: {
      ru: 'Закрытый дебют',
      uk: 'Закритий дебют',
      en: "Queen's Pawn Game",
    },
  },
  {
    eco: 'D02',
    moves: 'd4 d5 Nf3 Nf6 Bf4',
    names: {
      ru: 'Лондонская система',
      uk: 'Лондонська система',
      en: 'London System',
    },
  },
  {
    eco: 'D02',
    moves: 'd4 Nf6 Nf3 d5 Bf4',
    names: {
      ru: 'Лондонская система',
      uk: 'Лондонська система',
      en: 'London System',
    },
  },
  {
    eco: 'D05',
    moves: 'd4 d5 Nf3 Nf6 e3',
    names: {
      ru: 'Система Колле',
      uk: 'Система Колле',
      en: 'Colle System',
    },
  },
  {
    eco: 'D06',
    moves: 'd4 d5 c4',
    names: {
      ru: 'Ферзевый гамбит',
      uk: 'Ферзевий гамбіт',
      en: "Queen's Gambit",
    },
  },
  {
    eco: 'D08',
    moves: 'd4 d5 c4 e5',
    names: {
      ru: 'Контргамбит Альбина',
      uk: 'Контргамбіт Альбіна',
      en: 'Albin Countergambit',
    },
  },
  {
    eco: 'D10',
    moves: 'd4 d5 c4 c6',
    names: {
      ru: 'Славянская защита',
      uk: "Слов'янський захист",
      en: 'Slav Defense',
    },
  },
  {
    eco: 'D20',
    moves: 'd4 d5 c4 dxc4',
    names: {
      ru: 'Принятый ферзевый гамбит',
      uk: 'Прийнятий ферзевий гамбіт',
      en: "Queen's Gambit Accepted",
    },
  },
  {
    eco: 'D30',
    moves: 'd4 d5 c4 e6',
    names: {
      ru: 'Отказанный ферзевый гамбит',
      uk: 'Відхилений ферзевий гамбіт',
      en: "Queen's Gambit Declined",
    },
  },
  {
    eco: 'D80',
    moves: 'd4 Nf6 c4 g6 Nc3 d5',
    names: {
      ru: 'Защита Грюнфельда',
      uk: 'Захист Грюнфельда',
      en: 'Grünfeld Defense',
    },
  },
  {
    eco: 'E00',
    moves: 'd4 Nf6 c4 e6 g3',
    names: {
      ru: 'Каталонское начало',
      uk: 'Каталонський початок',
      en: 'Catalan Opening',
    },
  },
  {
    eco: 'E12',
    moves: 'd4 Nf6 c4 e6 Nf3 b6',
    names: {
      ru: 'Новоиндийская защита',
      uk: 'Новоіндійський захист',
      en: "Queen's Indian Defense",
    },
  },
  {
    eco: 'E20',
    moves: 'd4 Nf6 c4 e6 Nc3 Bb4',
    names: {
      ru: 'Защита Нимцовича',
      uk: 'Захист Німцовича',
      en: 'Nimzo-Indian Defense',
    },
  },
  {
    eco: 'E60',
    moves: 'd4 Nf6 c4 g6',
    names: {
      ru: 'Староиндийская защита',
      uk: 'Староіндійський захист',
      en: "King's Indian Defense",
    },
  },
];

const OPENING_MAP = new Map<string, OpeningEntry>(
  OPENING_BOOK.map((entry) => [entry.moves, entry])
);

const MAX_BOOK_PLIES = OPENING_BOOK.reduce(
  (max, entry) => Math.max(max, entry.moves.split(' ').length),
  0
);

export function detectOpening(
  moves: readonly Pick<MoveRecord, 'san'>[],
  initialFen?: string
): OpeningEntry | null {
  if (initialFen && initialFen !== DEFAULT_POSITION) return null;
  if (moves.length === 0) return null;

  const limit = Math.min(moves.length, MAX_BOOK_PLIES);
  let best: OpeningEntry | null = null;
  let line = '';

  for (let i = 0; i < limit; i++) {
    line = i === 0 ? moves[0].san : `${line} ${moves[i].san}`;
    const match = OPENING_MAP.get(line);
    if (match) {
      best = match;
    }
  }

  return best;
}

export function localizeOpeningName(
  entry: OpeningEntry,
  locale: Locale
): string {
  if (locale === 'tok') return entry.names.en;
  return entry.names[locale];
}
