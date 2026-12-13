export interface ChessPuzzle {
  id: string;
  title: string;
  rating: number;
  fen: string;
  solution: string[];
  description: string;
}

export interface PuzzleProgress {
  solvedIds: string[];
  streak: number;
}

const STORAGE_KEY = 'ddchess_puzzles_v1';

export const OFFLINE_PUZZLES: readonly ChessPuzzle[] = [
  {
    id: 'back-rank-1',
    title: 'Мат по 8-й горизонтали',
    rating: 600,
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    solution: ['d1d8'],
    description: 'Белые ставят мат в 1 ход, используя слабость последней горизонтали.',
  },
  {
    id: 'scholars-mate',
    title: 'Детский мат',
    rating: 700,
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    solution: ['h5f7'],
    description: 'Найдите решающий удар по пункту f7 в один ход.',
  },
  {
    id: 'arabian-mate',
    title: 'Арабский мат',
    rating: 850,
    fen: '7k/R7/5N2/8/8/8/8/5K2 w - - 0 1',
    solution: ['a7h7'],
    description: 'Классическое взаимодействие ладьи и коня на краю доски.',
  },
  {
    id: 'smothered-1',
    title: 'Спёртый мат конём',
    rating: 1050,
    fen: '6rk/6pp/7N/8/8/8/8/6K1 w - - 0 1',
    solution: ['h6f7'],
    description: 'Король чёрных заперт собственными фигурами.',
  },
  {
    id: 'rook-roller-2',
    title: 'Жертва ладьи на b8',
    rating: 1200,
    fen: 'r5k1/5ppp/8/8/8/8/1R3PPP/1R4K1 w - - 0 1',
    solution: ['b2b8', 'a8b8', 'b1b8'],
    description: 'Отвлечение и мат по 8-й горизонтали в 2 хода.',
  },
  {
    id: 'double-rook-e8',
    title: 'Прорыв по линии e',
    rating: 1300,
    fen: '3rr1k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1',
    solution: ['e2e8', 'd8e8', 'e1e8'],
    description: 'Размен с перегруженной защитой и матом в конце варианта.',
  },
  {
    id: 'royal-fork',
    title: 'Королевская вилка',
    rating: 1400,
    fen: '6k1/5ppp/2q5/5N2/8/8/5PPP/6K1 w - - 0 1',
    solution: ['f5e7', 'g8f8', 'e7c6'],
    description: 'Двойной удар конём на короля и ферзя.',
  },
  {
    id: 'philidor-legacy',
    title: 'Наследие Филидора',
    rating: 1650,
    fen: '5r1k/6pp/7N/8/8/8/Q7/6K1 w - - 0 1',
    solution: ['a2g8', 'f8g8', 'h6f7'],
    description: 'Жертва ферзя ради эффектного спёртого мата.',
  },
];

export function loadPuzzleProgress(): PuzzleProgress {
  if (typeof localStorage === 'undefined') {
    return { solvedIds: [], streak: 0 };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { solvedIds: [], streak: 0 };
    const parsed = JSON.parse(raw) as Partial<PuzzleProgress>;
    return {
      solvedIds: Array.isArray(parsed.solvedIds)
        ? parsed.solvedIds.filter((id): id is string => typeof id === 'string')
        : [],
      streak: typeof parsed.streak === 'number' && parsed.streak >= 0 ? parsed.streak : 0,
    };
  } catch {
    return { solvedIds: [], streak: 0 };
  }
}

export function savePuzzleSolved(puzzleId: string): PuzzleProgress {
  const prev = loadPuzzleProgress();
  const solvedSet = new Set(prev.solvedIds);
  const isNew = !solvedSet.has(puzzleId);
  solvedSet.add(puzzleId);
  const next: PuzzleProgress = {
    solvedIds: Array.from(solvedSet),
    streak: isNew ? prev.streak + 1 : Math.max(1, prev.streak),
  };

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}
