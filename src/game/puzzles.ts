export const PUZZLE_THEMES = [
  'mateIn1',
  'mateIn2',
  'mateIn3',
  'fork',
  'pin',
  'skewer',
  'sacrifice',
  'discoveredAttack',
  'backRankMate',
  'smotheredMate',
  'deflection',
  'attraction',
  'trappedPiece',
  'hangingPiece',
  'endgame',
  'promotion',
] as const;

export type PuzzleThemeId = (typeof PUZZLE_THEMES)[number];

export type PuzzleRatingBandId =
  | 'all'
  | '600-1100'
  | '1100-1500'
  | '1500-1900'
  | '1900-2300'
  | '2300+';

export interface ChessPuzzle {
  id: string;
  title: string;
  rating: number;
  fen: string;
  solution: string[];
  description: string;
  themes?: PuzzleThemeId[];
  setupMove?: string;
  source?: 'classic' | 'pack' | 'chesscom' | 'lichess';
  sourceUrl?: string;
}

export interface PuzzleProgress {
  solvedIds: string[];
  streak: number;
  bestStreak: number;
  rating: number;
  bestRating: number;
  totalSolved: number;
  rushBest: number;
  survivalBest: number;
}

const STORAGE_KEY = 'ddchess_puzzles_v1';
const DEFAULT_PUZZLE_RATING = 1200;
const MAX_STORED_SOLVED_IDS = 1200;
const THEME_SET = new Set<string>(PUZZLE_THEMES);

export const OFFLINE_PUZZLES: readonly ChessPuzzle[] = [
  {
    id: 'back-rank-1',
    title: 'Мат по 8-й горизонтали',
    rating: 600,
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    solution: ['d1d8'],
    description: 'Белые ставят мат в 1 ход, используя слабость последней горизонтали.',
    themes: ['mateIn1', 'backRankMate'],
    source: 'classic',
  },
  {
    id: 'scholars-mate',
    title: 'Детский мат',
    rating: 700,
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    solution: ['h5f7'],
    description: 'Найдите решающий удар по пункту f7 в один ход.',
    themes: ['mateIn1'],
    source: 'classic',
  },
  {
    id: 'arabian-mate',
    title: 'Арабский мат',
    rating: 850,
    fen: '7k/R7/5N2/8/8/8/8/5K2 w - - 0 1',
    solution: ['a7h7'],
    description: 'Классическое взаимодействие ладьи и коня на краю доски.',
    themes: ['mateIn1'],
    source: 'classic',
  },
  {
    id: 'smothered-1',
    title: 'Спёртый мат конём',
    rating: 1050,
    fen: '6rk/6pp/7N/8/8/8/8/6K1 w - - 0 1',
    solution: ['h6f7'],
    description: 'Король чёрных заперт собственными фигурами.',
    themes: ['mateIn1', 'smotheredMate'],
    source: 'classic',
  },
  {
    id: 'rook-roller-2',
    title: 'Жертва ладьи на b8',
    rating: 1200,
    fen: 'r5k1/5ppp/8/8/8/8/1R3PPP/1R4K1 w - - 0 1',
    solution: ['b2b8', 'a8b8', 'b1b8'],
    description: 'Отвлечение и мат по 8-й горизонтали в 2 хода.',
    themes: ['mateIn2', 'backRankMate', 'sacrifice'],
    source: 'classic',
  },
  {
    id: 'double-rook-e8',
    title: 'Прорыв по линии e',
    rating: 1300,
    fen: '3rr1k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1',
    solution: ['e2e8', 'd8e8', 'e1e8'],
    description: 'Размен с перегруженной защитой и матом в конце варианта.',
    themes: ['mateIn2', 'backRankMate', 'deflection'],
    source: 'classic',
  },
  {
    id: 'royal-fork',
    title: 'Королевская вилка',
    rating: 1400,
    fen: '6k1/5ppp/2q5/5N2/8/8/5PPP/6K1 w - - 0 1',
    solution: ['f5e7', 'g8f8', 'e7c6'],
    description: 'Двойной удар конём на короля и ферзя.',
    themes: ['fork'],
    source: 'classic',
  },
  {
    id: 'philidor-legacy',
    title: 'Наследие Филидора',
    rating: 1650,
    fen: '5r1k/6pp/7N/8/8/8/Q7/6K1 w - - 0 1',
    solution: ['a2g8', 'f8g8', 'h6f7'],
    description: 'Жертва ферзя ради эффектного спёртого мата.',
    themes: ['mateIn2', 'smotheredMate', 'sacrifice'],
    source: 'classic',
  },
];

function emptyProgress(): PuzzleProgress {
  return {
    solvedIds: [],
    streak: 0,
    bestStreak: 0,
    rating: DEFAULT_PUZZLE_RATING,
    bestRating: DEFAULT_PUZZLE_RATING,
    totalSolved: 0,
    rushBest: 0,
    survivalBest: 0,
  };
}

export function loadPuzzleProgress(): PuzzleProgress {
  if (typeof localStorage === 'undefined') {
    return emptyProgress();
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyProgress();
    const parsed = JSON.parse(raw) as Partial<PuzzleProgress>;
    const solvedIds = Array.isArray(parsed.solvedIds)
      ? parsed.solvedIds.filter((id): id is string => typeof id === 'string')
      : [];
    const streak =
      typeof parsed.streak === 'number' && Number.isFinite(parsed.streak) && parsed.streak >= 0
        ? Math.floor(parsed.streak)
        : 0;
    const bestStreak =
      typeof parsed.bestStreak === 'number' &&
      Number.isFinite(parsed.bestStreak) &&
      parsed.bestStreak >= streak
        ? Math.floor(parsed.bestStreak)
        : streak;
    const rating =
      typeof parsed.rating === 'number' && Number.isFinite(parsed.rating)
        ? Math.max(400, Math.min(3400, Math.round(parsed.rating)))
        : DEFAULT_PUZZLE_RATING;
    const bestRating =
      typeof parsed.bestRating === 'number' &&
      Number.isFinite(parsed.bestRating) &&
      parsed.bestRating >= rating
        ? Math.max(400, Math.min(3400, Math.round(parsed.bestRating)))
        : rating;
    const totalSolved =
      typeof parsed.totalSolved === 'number' &&
      Number.isFinite(parsed.totalSolved) &&
      parsed.totalSolved >= solvedIds.length
        ? Math.floor(parsed.totalSolved)
        : solvedIds.length;
    const rushBest =
      typeof parsed.rushBest === 'number' &&
      Number.isFinite(parsed.rushBest) &&
      parsed.rushBest >= 0
        ? Math.floor(parsed.rushBest)
        : 0;
    const survivalBest =
      typeof parsed.survivalBest === 'number' &&
      Number.isFinite(parsed.survivalBest) &&
      parsed.survivalBest >= 0
        ? Math.floor(parsed.survivalBest)
        : 0;

    return {
      solvedIds,
      streak,
      bestStreak,
      rating,
      bestRating,
      totalSolved,
      rushBest,
      survivalBest,
    };
  } catch {
    return emptyProgress();
  }
}

function persistProgress(next: PuzzleProgress): PuzzleProgress {
  if (typeof localStorage !== 'undefined') {
    try {
      const trimmed: PuzzleProgress =
        next.solvedIds.length > MAX_STORED_SOLVED_IDS
          ? {
              ...next,
              solvedIds: next.solvedIds.slice(
                next.solvedIds.length - MAX_STORED_SOLVED_IDS
              ),
            }
          : next;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      return trimmed;
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function savePuzzleSolved(puzzleId: string): PuzzleProgress {
  const prev = loadPuzzleProgress();
  const solvedSet = new Set(prev.solvedIds);
  const isNew = !solvedSet.has(puzzleId);
  solvedSet.add(puzzleId);
  const nextStreak = isNew ? prev.streak + 1 : Math.max(1, prev.streak);
  const next: PuzzleProgress = {
    ...prev,
    solvedIds: Array.from(solvedSet),
    streak: nextStreak,
    bestStreak: Math.max(prev.bestStreak, nextStreak),
    totalSolved: isNew ? prev.totalSolved + 1 : prev.totalSolved,
  };
  return persistProgress(next);
}

export function computePuzzleEloDelta(
  playerRating: number,
  puzzleRating: number,
  solved: boolean,
  usedHint: boolean
): number {
  const expected = 1 / (1 + Math.pow(10, (puzzleRating - playerRating) / 400));
  const score = solved ? (usedHint ? 0.55 : 1) : 0;
  const kFactor = 28;
  const raw = Math.round(kFactor * (score - expected));
  if (solved && !usedHint) return Math.max(4, Math.min(30, raw));
  if (!solved) return Math.min(-4, Math.max(-30, raw));
  return Math.max(-8, Math.min(12, raw));
}

export function recordPuzzleAttempt(params: {
  puzzleId: string;
  puzzleRating: number;
  solved: boolean;
  usedHint: boolean;
  rated: boolean;
}): { progress: PuzzleProgress; ratingDelta: number } {
  const prev = loadPuzzleProgress();
  const alreadySolved = prev.solvedIds.includes(params.puzzleId);
  const ratingDelta = params.rated
    ? computePuzzleEloDelta(
        prev.rating,
        params.puzzleRating,
        params.solved,
        params.usedHint
      )
    : 0;

  const nextRating = params.rated
    ? Math.max(400, Math.min(3400, prev.rating + ratingDelta))
    : prev.rating;

  const solvedSet = new Set(prev.solvedIds);
  let nextStreak = prev.streak;
  let nextTotalSolved = prev.totalSolved;

  if (params.solved) {
    if (!alreadySolved) {
      solvedSet.add(params.puzzleId);
      nextTotalSolved += 1;
      nextStreak += 1;
    } else if (nextStreak === 0) {
      nextStreak = 1;
    }
  } else if (params.rated) {
    nextStreak = 0;
  }

  const next = persistProgress({
    ...prev,
    solvedIds: Array.from(solvedSet),
    streak: nextStreak,
    bestStreak: Math.max(prev.bestStreak, nextStreak),
    rating: nextRating,
    bestRating: Math.max(prev.bestRating, nextRating),
    totalSolved: nextTotalSolved,
  });

  return { progress: next, ratingDelta };
}

export function saveRushBest(score: number): PuzzleProgress {
  const prev = loadPuzzleProgress();
  if (score <= prev.rushBest) return prev;
  return persistProgress({ ...prev, rushBest: Math.floor(score) });
}

export function saveSurvivalBest(score: number): PuzzleProgress {
  const prev = loadPuzzleProgress();
  if (score <= prev.survivalBest) return prev;
  return persistProgress({ ...prev, survivalBest: Math.floor(score) });
}

export function decodePuzzlePack(raw: unknown): ChessPuzzle[] {
  if (!raw || typeof raw !== 'object') return [];
  const obj = raw as { themes?: unknown; puzzles?: unknown };
  if (!Array.isArray(obj.themes) || !Array.isArray(obj.puzzles)) return [];

  const themeLookup = obj.themes.map((t) =>
    typeof t === 'string' && THEME_SET.has(t) ? (t as PuzzleThemeId) : null
  );

  const out: ChessPuzzle[] = [];
  for (const entry of obj.puzzles) {
    if (!Array.isArray(entry) || entry.length < 5) continue;
    const [id, fen, movesStr, rating, themeIndices, setupMove] = entry;
    if (
      typeof id !== 'string' ||
      typeof fen !== 'string' ||
      typeof movesStr !== 'string' ||
      typeof rating !== 'number' ||
      !Number.isFinite(rating)
    ) {
      continue;
    }

    const solution = movesStr.trim().split(/\s+/).filter(Boolean);
    if (solution.length === 0) continue;

    const themes: PuzzleThemeId[] = [];
    if (Array.isArray(themeIndices)) {
      for (const idx of themeIndices) {
        if (typeof idx === 'number') {
          const mapped = themeLookup[idx];
          if (mapped && !themes.includes(mapped)) {
            themes.push(mapped);
          }
        }
      }
    }

    out.push({
      id,
      title: '',
      rating: Math.round(rating),
      fen,
      solution,
      description: '',
      themes,
      setupMove: typeof setupMove === 'string' && setupMove.length >= 4 ? setupMove : undefined,
      source: 'pack',
      sourceUrl: `https://lichess.org/training/${encodeURIComponent(id)}`,
    });
  }

  return out;
}

let cachedPack: ChessPuzzle[] | null = null;
let packLoadPromise: Promise<ChessPuzzle[]> | null = null;

export function loadOfflinePuzzlePack(
  fetchImpl?: typeof fetch
): Promise<ChessPuzzle[]> {
  if (cachedPack && !fetchImpl) {
    return Promise.resolve(cachedPack);
  }
  if (packLoadPromise && !fetchImpl) {
    return packLoadPromise;
  }

  const doFetch = async (): Promise<ChessPuzzle[]> => {
    try {
      const fn = fetchImpl ?? fetch;
      const baseUrl =
        typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
          ? import.meta.env.BASE_URL
          : './';
      const url = `${baseUrl}puzzles/pack.json`;
      const res = await fn(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) return [];
      const data = await res.json();
      const decoded = decodePuzzlePack(data);
      if (!fetchImpl) {
        cachedPack = decoded;
      }
      return decoded;
    } catch {
      return [];
    } finally {
      if (!fetchImpl) {
        packLoadPromise = null;
      }
    }
  };

  const p = doFetch();
  if (!fetchImpl) {
    packLoadPromise = p;
  }
  return p;
}

export function getRatingBandBounds(
  band: PuzzleRatingBandId
): { min: number; max: number } {
  switch (band) {
    case '600-1100':
      return { min: 0, max: 1100 };
    case '1100-1500':
      return { min: 1100, max: 1500 };
    case '1500-1900':
      return { min: 1500, max: 1900 };
    case '1900-2300':
      return { min: 1900, max: 2300 };
    case '2300+':
      return { min: 2300, max: 9999 };
    default:
      return { min: 0, max: 9999 };
  }
}

export function filterPuzzles(
  pool: readonly ChessPuzzle[],
  options: {
    theme?: 'all' | PuzzleThemeId;
    ratingBand?: PuzzleRatingBandId;
    unsolvedOnly?: boolean;
    solvedSet?: Set<string>;
  }
): ChessPuzzle[] {
  const { theme = 'all', ratingBand = 'all', unsolvedOnly = false, solvedSet } = options;
  const bounds = getRatingBandBounds(ratingBand);

  return pool.filter((p) => {
    if (p.rating < bounds.min || p.rating > bounds.max) return false;
    if (theme !== 'all' && !(p.themes && p.themes.includes(theme))) return false;
    if (unsolvedOnly && solvedSet?.has(p.id)) return false;
    return true;
  });
}

export function pickNextAdaptivePuzzle(
  pool: readonly ChessPuzzle[],
  targetRating: number,
  excludeIds: Set<string>,
  tolerance = 140
): ChessPuzzle | null {
  if (pool.length === 0) return null;

  const pickRandom = (list: ChessPuzzle[]): ChessPuzzle =>
    list[Math.floor(Math.random() * list.length)];

  const bands = [tolerance, tolerance * 2, tolerance * 4, Infinity];
  for (const tol of bands) {
    const candidates = pool.filter(
      (p) => !excludeIds.has(p.id) && Math.abs(p.rating - targetRating) <= tol
    );
    if (candidates.length > 0) {
      return pickRandom(candidates);
    }
  }

  // All excluded; fall back to closest rating band from full pool
  const fallback = pool.filter(
    (p) => Math.abs(p.rating - targetRating) <= tolerance * 2
  );
  return fallback.length > 0 ? pickRandom(fallback) : pickRandom(pool as ChessPuzzle[]);
}
