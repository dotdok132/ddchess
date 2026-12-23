import { Chess } from 'chess.js';
import { UciEngineClient } from '../engine/uciClient';
import { normalizeScoreToWhite, type ParsedInfoLine } from '../engine/uciParser';
import {
  DEFAULT_POSITION,
  analyzePositionStatus,
  getTerminalEval,
} from '../game/chessHelpers';
import type { EvalScore, MoveRecord } from '../game/types';
import type { Locale } from '../i18n/types';
import {
  buildGameReviewReport,
  type GameReviewReport,
  type PositionAnalysis,
} from './reviewClassifier';

export type ReviewDepthMode = 'fast' | 'balanced' | 'deep';

export const REVIEW_DEPTH_CONFIG: Record<
  ReviewDepthMode,
  { depth: number; movetime: number }
> = {
  fast: { depth: 10, movetime: 110 },
  balanced: { depth: 12, movetime: 200 },
  deep: { depth: 15, movetime: 420 },
};

export async function analyzeGameWithStockfish(
  moves: MoveRecord[],
  onProgress: (completed: number, total: number) => void,
  signal: AbortSignal,
  locale: Locale = 'ru',
  initialFen: string = DEFAULT_POSITION,
  depthMode: ReviewDepthMode = 'balanced'
): Promise<GameReviewReport> {
  if (signal.aborted) {
    throw new DOMException('Game review aborted', 'AbortError');
  }

  const workerUrl = new URL(
    'engine/stockfish-19-lite-single.js',
    window.location.href
  ).href;

  const client = new UciEngineClient(workerUrl);

  const onAbort = () => {
    client.terminate();
  };
  signal.addEventListener('abort', onAbort, { once: true });

  try {
    await client.init();
    if (signal.aborted) {
      throw new DOMException('Game review aborted', 'AbortError');
    }

    const fens = [initialFen, ...moves.map((m) => m.fenAfter)];
    const total = fens.length;
    const analyses: PositionAnalysis[] = [];

    for (let i = 0; i < total; i++) {
      if (signal.aborted) {
        throw new DOMException('Game review aborted', 'AbortError');
      }

      const fen = fens[i];
      const status = analyzePositionStatus(fen);
      const terminal = getTerminalEval(status);

      if (terminal) {
        analyses.push({ score: terminal, bestMoveUci: null });
        onProgress(i + 1, total);
        continue;
      }

      const chess = new Chess(fen);
      const sideToMove = chess.turn();
      let deepestInfo: ParsedInfoLine | null = null;

      const depthCfg = REVIEW_DEPTH_CONFIG[depthMode];
      const result = await client.search({
        fen,
        depth: depthCfg.depth,
        movetime: depthCfg.movetime,
        options: {
          UCI_LimitStrength: false,
          MultiPV: 1,
        },
        onInfo: (info) => {
          if (info.multipv === 1) {
            deepestInfo = info;
          }
        },
      });

      if (signal.aborted || result.aborted) {
        throw new DOMException('Game review aborted', 'AbortError');
      }

      const candidate =
        deepestInfo ??
        result.candidates.find((c) => c.multipv === 1) ??
        result.candidates[0] ??
        null;

      const score: EvalScore = candidate
        ? {
            ...normalizeScoreToWhite(candidate.score, sideToMove),
            depth: candidate.depth,
          }
        : { type: 'cp', value: 0 };

      analyses.push({
        score,
        bestMoveUci: result.bestMove ?? candidate?.pv[0] ?? null,
        pv: candidate?.pv ?? [],
      });

      onProgress(i + 1, total);
    }

    return buildGameReviewReport(moves, analyses, locale, initialFen);
  } finally {
    signal.removeEventListener('abort', onAbort);
    client.terminate();
  }
}
