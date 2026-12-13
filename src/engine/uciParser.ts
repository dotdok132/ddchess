export type ScoreType = 'cp' | 'mate';

export interface EngineScore {
  type: ScoreType;
  value: number;
}

export interface ParsedInfoLine {
  depth: number;
  seldepth?: number;
  multipv: number;
  score: EngineScore;
  pv: string[];
}

export interface ParsedBestMove {
  bestMove: string;
  ponder?: string;
}

export interface UciSpinOption {
  name: string;
  min: number;
  max: number;
  defaultValue: number;
}

export function parseUciOption(line: string): UciSpinOption | null {
  if (!line.startsWith('option name ')) return null;
  const match = line.match(
    /^option name (.+?) type spin default (-?\d+) min (-?\d+) max (-?\d+)/
  );
  if (!match) return null;
  return {
    name: match[1],
    defaultValue: Number(match[2]),
    min: Number(match[3]),
    max: Number(match[4]),
  };
}

export function parseInfoLine(line: string): ParsedInfoLine | null {
  if (!line.startsWith('info ')) return null;
  if (line.includes(' score ') === false) return null;
  // Ignore upperbound/lowerbound aspiration retries without full score certainty if desired,
  // or keep them? Better ignore upperbound/lowerbound for clean UI/MultiPV selection.
  if (line.includes(' upperbound') || line.includes(' lowerbound')) return null;

  const depthMatch = line.match(/\bdepth (\d+)/);
  const scoreMatch = line.match(/\bscore (cp|mate) (-?\d+)/);
  if (!depthMatch || !scoreMatch) return null;

  const seldepthMatch = line.match(/\bseldepth (\d+)/);
  const multipvMatch = line.match(/\bmultipv (\d+)/);
  const pvMatch = line.match(/\bpv (.+)$/);

  return {
    depth: Number(depthMatch[1]),
    seldepth: seldepthMatch ? Number(seldepthMatch[1]) : undefined,
    multipv: multipvMatch ? Number(multipvMatch[1]) : 1,
    score: {
      type: scoreMatch[1] as ScoreType,
      value: Number(scoreMatch[2]),
    },
    pv: pvMatch ? pvMatch[1].trim().split(/\s+/).filter(Boolean) : [],
  };
}

export function parseBestMove(line: string): ParsedBestMove | null {
  if (!line.startsWith('bestmove ')) return null;
  const parts = line.trim().split(/\s+/);
  const bestMove = parts[1];
  if (!bestMove || bestMove === '(none)') return null;
  const ponder = parts[2] === 'ponder' && parts[3] ? parts[3] : undefined;
  return { bestMove, ponder };
}

/**
 * Stockfish reports scores relative to the side to move.
 * Normalize to White's perspective (+ = White better, - = Black better).
 */
export function normalizeScoreToWhite(
  score: EngineScore,
  sideToMove: 'w' | 'b'
): EngineScore {
  if (sideToMove === 'w') return score;
  return {
    type: score.type,
    value: score.value === 0 ? 0 : -score.value,
  };
}
