import { Chess } from 'chess.js';
import { PUZZLE_THEMES, type ChessPuzzle, type PuzzleThemeId } from './puzzles';

const THEME_SET = new Set<string>(PUZZLE_THEMES);

export interface PuzzleFetchOptions {
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

function mapKnownThemes(rawThemes: unknown): PuzzleThemeId[] {
  if (!Array.isArray(rawThemes)) return [];
  const out: PuzzleThemeId[] = [];
  for (const item of rawThemes) {
    if (typeof item === 'string' && THEME_SET.has(item)) {
      const id = item as PuzzleThemeId;
      if (!out.includes(id)) out.push(id);
    }
  }
  return out;
}

export function parseChessComPuzzleResponse(raw: unknown): ChessPuzzle | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  if (typeof data.pgn !== 'string' || !data.pgn.trim()) return null;

  try {
    const chess = new Chess();
    chess.loadPgn(data.pgn);
    const headers = chess.getHeaders();
    const startFen =
      headers.FEN && typeof headers.FEN === 'string'
        ? new Chess(headers.FEN).fen()
        : typeof data.fen === 'string'
          ? new Chess(data.fen).fen()
          : null;
    if (!startFen) return null;

    const history = chess.history({ verbose: true });
    if (history.length === 0) return null;

    const uciMoves = history.map(
      (h) => `${h.from}${h.to}${h.promotion ?? ''}`
    );
    // Ensure odd number of plies so the player plays the final move
    const solution =
      uciMoves.length % 2 === 0 && uciMoves.length > 1
        ? uciMoves.slice(0, uciMoves.length - 1)
        : uciMoves;

    if (solution.length === 0) return null;

    // Validate full solution from startFen
    const verify = new Chess(startFen);
    for (const uci of solution) {
      const res = verify.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4] as 'q' | 'r' | 'b' | 'n' | undefined,
      });
      if (!res) return null;
    }

    const title =
      typeof data.title === 'string' && data.title.trim()
        ? data.title.trim()
        : 'Chess.com Puzzle';
    const url = typeof data.url === 'string' ? data.url : undefined;
    const idSeed =
      typeof data.publish_time === 'number'
        ? String(data.publish_time)
        : url
          ? url.split('/').pop() || title
          : `${Date.now()}`;
    const fullMoves = Math.ceil(solution.length / 2);
    const rating = Math.min(2400, 950 + fullMoves * 180);
    const themes: PuzzleThemeId[] = [];
    if (verify.isCheckmate()) {
      if (fullMoves === 1) themes.push('mateIn1');
      else if (fullMoves === 2) themes.push('mateIn2');
      else if (fullMoves === 3) themes.push('mateIn3');
    }

    return {
      id: `cc-${idSeed}`,
      title,
      rating,
      fen: startFen,
      solution,
      description: '',
      themes,
      source: 'chesscom',
      sourceUrl: url,
    };
  } catch {
    return null;
  }
}

export function parseLichessPuzzleResponse(raw: unknown): ChessPuzzle | null {
  if (!raw || typeof raw !== 'object') return null;
  const root = raw as Record<string, unknown>;
  const puzzleObj =
    root.puzzle && typeof root.puzzle === 'object'
      ? (root.puzzle as Record<string, unknown>)
      : null;
  if (!puzzleObj) return null;

  const id = typeof puzzleObj.id === 'string' ? puzzleObj.id : null;
  const rating =
    typeof puzzleObj.rating === 'number' && Number.isFinite(puzzleObj.rating)
      ? Math.round(puzzleObj.rating)
      : 1500;
  const rawSolution = Array.isArray(puzzleObj.solution)
    ? puzzleObj.solution.filter((m): m is string => typeof m === 'string' && m.length >= 4)
    : [];
  if (!id || rawSolution.length === 0) return null;

  const themes = mapKnownThemes(puzzleObj.themes);
  const setupMoveDirect =
    typeof puzzleObj.lastMove === 'string' && puzzleObj.lastMove.length >= 4
      ? puzzleObj.lastMove
      : undefined;

  let startFen: string | null = null;
  let setupMove: string | undefined = setupMoveDirect;

  if (typeof puzzleObj.fen === 'string' && puzzleObj.fen.trim()) {
    try {
      startFen = new Chess(puzzleObj.fen).fen();
    } catch {
      startFen = null;
    }
  }

  // Fallback for /api/puzzle/batch/mix which supplies game.pgn + puzzle.initialPly
  if (
    !startFen &&
    root.game &&
    typeof root.game === 'object' &&
    typeof (root.game as Record<string, unknown>).pgn === 'string' &&
    typeof puzzleObj.initialPly === 'number'
  ) {
    try {
      const gamePgn = (root.game as Record<string, unknown>).pgn as string;
      const initialPly = puzzleObj.initialPly;
      const replay = new Chess();
      replay.loadPgn(gamePgn);
      const history = replay.history({ verbose: true });
      const targetPly = initialPly + 1;
      if (targetPly > 0 && targetPly <= history.length) {
        const sub = new Chess();
        for (let i = 0; i < targetPly; i++) {
          sub.move({
            from: history[i].from,
            to: history[i].to,
            promotion: history[i].promotion as 'q' | 'r' | 'b' | 'n' | undefined,
          });
        }
        startFen = sub.fen();
        const last = history[targetPly - 1];
        setupMove = `${last.from}${last.to}${last.promotion ?? ''}`;
      }
    } catch {
      startFen = null;
    }
  }

  if (!startFen) return null;

  try {
    const verify = new Chess(startFen);
    for (const uci of rawSolution) {
      const res = verify.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4] as 'q' | 'r' | 'b' | 'n' | undefined,
      });
      if (!res) return null;
    }
  } catch {
    return null;
  }

  return {
    id: `li-${id}`,
    title: '',
    rating,
    fen: startFen,
    solution: rawSolution,
    description: '',
    themes,
    setupMove,
    source: 'lichess',
    sourceUrl: `https://lichess.org/training/${encodeURIComponent(id)}`,
  };
}

async function fetchJson(
  url: string,
  options?: PuzzleFetchOptions
): Promise<unknown> {
  const fn = options?.fetchImpl ?? fetch;
  const res = await fn(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: options?.signal,
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

export async function fetchChessComDailyPuzzle(
  options?: PuzzleFetchOptions
): Promise<ChessPuzzle | null> {
  const data = await fetchJson('https://api.chess.com/pub/puzzle', options);
  return parseChessComPuzzleResponse(data);
}

export async function fetchChessComRandomPuzzle(
  options?: PuzzleFetchOptions
): Promise<ChessPuzzle | null> {
  const data = await fetchJson('https://api.chess.com/pub/puzzle/random', options);
  return parseChessComPuzzleResponse(data);
}

export async function fetchLichessDailyPuzzle(
  options?: PuzzleFetchOptions
): Promise<ChessPuzzle | null> {
  const data = await fetchJson('https://lichess.org/api/puzzle/daily', options);
  return parseLichessPuzzleResponse(data);
}

export async function fetchLichessMixBatch(
  nb = 10,
  options?: PuzzleFetchOptions
): Promise<ChessPuzzle[]> {
  const clamped = Math.max(1, Math.min(20, Math.round(nb)));
  const data = await fetchJson(
    `https://lichess.org/api/puzzle/batch/mix?nb=${clamped}`,
    options
  );
  if (!data || typeof data !== 'object') return [];
  const list = (data as { puzzles?: unknown }).puzzles;
  if (!Array.isArray(list)) return [];
  const out: ChessPuzzle[] = [];
  for (const item of list) {
    const parsed = parseLichessPuzzleResponse(item);
    if (parsed) out.push(parsed);
  }
  return out;
}
