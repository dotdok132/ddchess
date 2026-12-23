import { Chess, type Square } from 'chess.js';
import { DEFAULT_POSITION, evalToWhitePercent } from '../game/chessHelpers';
import type { EvalScore, MoveRecord, PlayerColor } from '../game/types';
import type { Locale } from '../i18n/types';
import { explainReviewedMove, pvToSanLine } from './coachExplainer';

export type MoveClassification =
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

export interface ClassificationMeta {
  symbol: string;
  label: string;
  color: string;
}

export const CLASSIFICATION_META: Record<
  MoveClassification,
  ClassificationMeta
> = {
  great: { symbol: '!', label: 'Отличный', color: '#5b9bd5' },
  best: { symbol: '★', label: 'Лучший', color: '#7fa650' },
  excellent: { symbol: '✓', label: 'Сильный', color: '#8db860' },
  good: { symbol: '•', label: 'Хороший', color: '#97a38a' },
  inaccuracy: { symbol: '?!', label: 'Неточность', color: '#e0b44c' },
  mistake: { symbol: '?', label: 'Ошибка', color: '#d9843b' },
  blunder: { symbol: '??', label: 'Зевок', color: '#d1483f' },
};

export interface PositionAnalysis {
  score: EvalScore;
  bestMoveUci: string | null;
  pv?: string[];
}

export interface ReviewedMove {
  ply: number;
  san: string;
  uci: string;
  from: Square;
  to: Square;
  color: PlayerColor;
  evalBefore: EvalScore;
  evalAfter: EvalScore;
  winBefore: number;
  winAfter: number;
  winLoss: number;
  accuracy: number;
  classification: MoveClassification;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  isKeyMoment: boolean;
  explanation: string;
  refutationSanLine: string[];
}

export interface SideReviewSummary {
  accuracy: number;
  counts: Record<MoveClassification, number>;
}

export interface EvalPoint {
  ply: number;
  whitePercent: number;
  score: EvalScore;
  classification?: MoveClassification;
}

export interface GameReviewReport {
  moves: ReviewedMove[];
  evalPoints: EvalPoint[];
  white: SideReviewSummary;
  black: SideReviewSummary;
}

export function scoreToWinPercentWhite(score: EvalScore): number {
  if (score.type === 'mate') {
    if (score.value > 0) return 100;
    if (score.value < 0) return 0;
    return 50;
  }

  const cp = Math.max(-2000, Math.min(2000, score.value));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function computeMoveAccuracy(winLoss: number): number {
  if (winLoss <= 0) return 100;
  const raw = 103.1668 * Math.exp(-0.04354 * winLoss) - 3.1669;
  return Math.max(0, Math.min(100, raw));
}

export function classifyMove(params: {
  winLoss: number;
  winBeforeMover: number;
  playedUci: string;
  bestMoveUci: string | null;
  isCaptureOrCheck: boolean;
}): MoveClassification {
  const { winLoss, winBeforeMover, playedUci, bestMoveUci, isCaptureOrCheck } =
    params;

  const matchesBest = bestMoveUci !== null && playedUci === bestMoveUci;
  if (matchesBest || winLoss <= 0.5) {
    if (
      matchesBest &&
      winBeforeMover >= 35 &&
      winBeforeMover <= 75 &&
      isCaptureOrCheck
    ) {
      return 'great';
    }
    return 'best';
  }

  if (winLoss <= 2.5) return 'excellent';
  if (winLoss <= 6) return 'good';
  if (winLoss <= 12) return 'inaccuracy';
  if (winLoss <= 22) return 'mistake';
  return 'blunder';
}

export function uciToSan(fen: string, uci: string | null): string | null {
  if (!uci || uci.length < 4) return null;
  try {
    const chess = new Chess(fen);
    const from = uci.slice(0, 2) as Square;
    const to = uci.slice(2, 4) as Square;
    const promotion = uci[4] as 'q' | 'r' | 'b' | 'n' | undefined;
    const move = chess.move({ from, to, promotion });
    return move ? move.san : null;
  } catch {
    return null;
  }
}

function emptyCounts(): Record<MoveClassification, number> {
  return {
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };
}

export function buildGameReviewReport(
  moves: MoveRecord[],
  positionAnalyses: PositionAnalysis[],
  locale: Locale = 'ru',
  initialFen: string = DEFAULT_POSITION
): GameReviewReport {
  if (positionAnalyses.length < moves.length + 1) {
    throw new Error(
      `Expected at least ${moves.length + 1} analyses, got ${positionAnalyses.length}`
    );
  }

  const reviewedMoves: ReviewedMove[] = [];
  const evalPoints: EvalPoint[] = [
    {
      ply: 0,
      whitePercent: evalToWhitePercent(positionAnalyses[0].score),
      score: positionAnalyses[0].score,
    },
  ];

  const whiteCounts = emptyCounts();
  const blackCounts = emptyCounts();
  const whiteAccs: number[] = [];
  const blackAccs: number[] = [];

  for (let i = 0; i < moves.length; i++) {
    const move = moves[i];
    const fenBefore = i === 0 ? initialFen : moves[i - 1].fenAfter;
    const before = positionAnalyses[i];
    const after = positionAnalyses[i + 1];

    const whiteWinBefore = scoreToWinPercentWhite(before.score);
    const whiteWinAfter = scoreToWinPercentWhite(after.score);

    const winBeforeMover =
      move.color === 'w' ? whiteWinBefore : 100 - whiteWinBefore;
    const winAfterMover =
      move.color === 'w' ? whiteWinAfter : 100 - whiteWinAfter;

    const winLoss = Math.max(0, winBeforeMover - winAfterMover);
    const accuracy = computeMoveAccuracy(winLoss);
    const isCaptureOrCheck =
      Boolean(move.captured) ||
      move.san.includes('+') ||
      move.san.includes('#');

    const classification = classifyMove({
      winLoss,
      winBeforeMover,
      playedUci: move.uci,
      bestMoveUci: before.bestMoveUci,
      isCaptureOrCheck,
    });

    const bestMoveSan =
      before.bestMoveUci && before.bestMoveUci !== move.uci
        ? uciToSan(fenBefore, before.bestMoveUci)
        : null;

    const isKeyMoment =
      classification === 'inaccuracy' ||
      classification === 'mistake' ||
      classification === 'blunder';

    const refutationPv = after.pv ?? [];
    const refutationSanLine = pvToSanLine(move.fenAfter, refutationPv, 4);
    const explanation = explainReviewedMove({
      fenBefore,
      fenAfter: move.fenAfter,
      playedMove: move,
      classification,
      evalBefore: before.score,
      evalAfter: after.score,
      bestMoveUci: before.bestMoveUci,
      bestMoveSan,
      refutationPv,
      locale,
    });

    const reviewed: ReviewedMove = {
      ply: move.ply,
      san: move.san,
      uci: move.uci,
      from: move.from,
      to: move.to,
      color: move.color,
      evalBefore: before.score,
      evalAfter: after.score,
      winBefore: winBeforeMover,
      winAfter: winAfterMover,
      winLoss,
      accuracy,
      classification,
      bestMoveUci: before.bestMoveUci,
      bestMoveSan,
      isKeyMoment,
      explanation,
      refutationSanLine,
    };

    reviewedMoves.push(reviewed);
    evalPoints.push({
      ply: move.ply,
      whitePercent: evalToWhitePercent(after.score),
      score: after.score,
      classification,
    });

    if (move.color === 'w') {
      whiteCounts[classification]++;
      whiteAccs.push(accuracy);
    } else {
      blackCounts[classification]++;
      blackAccs.push(accuracy);
    }
  }

  const avg = (arr: number[]) =>
    arr.length === 0
      ? 100
      : Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10;

  return {
    moves: reviewedMoves,
    evalPoints,
    white: {
      accuracy: avg(whiteAccs),
      counts: whiteCounts,
    },
    black: {
      accuracy: avg(blackAccs),
      counts: blackCounts,
    },
  };
}
