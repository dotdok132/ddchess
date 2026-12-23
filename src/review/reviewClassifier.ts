import { Chess, type Square } from 'chess.js';
import { DEFAULT_POSITION, evalToWhitePercent } from '../game/chessHelpers';
import type { EvalScore, MoveRecord, PlayerColor } from '../game/types';
import type { Locale } from '../i18n/types';
import { explainReviewedMove, pvToSanLine } from './coachExplainer';

export type MoveClassification =
  | 'brilliant'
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
  brilliant: { symbol: '!!', label: 'Блестящий', color: '#1bada6' },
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
  fenBefore: string;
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
  estimatedElo: number;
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

const SACRIFICE_PIECE_VALUE: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

export function isMaterialSacrifice(
  fenBefore: string,
  fenAfter: string,
  playedMove: MoveRecord
): boolean {
  if (playedMove.promotion || playedMove.piece === 'k') {
    return false;
  }

  try {
    const before = new Chess(fenBefore);
    const after = new Chess(fenAfter);
    const moverColor = playedMove.color;
    const oppMovesAfter = after.moves({ verbose: true });
    if (oppMovesAfter.length === 0) return false;

    const capturedVal = playedMove.captured
      ? SACRIFICE_PIECE_VALUE[playedMove.captured] ?? 0
      : 0;
    const movedVal = SACRIFICE_PIECE_VALUE[playedMove.piece] ?? 0;

    // (a) Moved a minor/major piece en prise to a lesser piece or without taking equal material
    if (playedMove.piece !== 'p') {
      const capturesOfMoved = oppMovesAfter.filter(
        (m) => Boolean(m.captured) && m.to === playedMove.to
      );
      if (capturesOfMoved.length > 0) {
        const minAttackerVal = Math.min(
          ...capturesOfMoved.map((m) => SACRIFICE_PIECE_VALUE[m.piece] ?? 100)
        );
        if (movedVal > capturedVal || minAttackerVal < movedVal) {
          return true;
        }
      }
    }

    // (b) Left another minor/major piece hanging that was NOT capturable before
    const beforeTurn = before.turn();
    if (beforeTurn !== moverColor) return false;
    const otherCapturesAfter = oppMovesAfter.filter(
      (m) =>
        Boolean(m.captured) &&
        m.to !== playedMove.to &&
        (SACRIFICE_PIECE_VALUE[m.captured!] ?? 0) >= 3
    );
    if (otherCapturesAfter.length === 0) return false;

    // Check which squares of mover's color were already attacked by opponent before
    const oppColor: PlayerColor = moverColor === 'w' ? 'b' : 'w';
    for (const cap of otherCapturesAfter) {
      const pieceOnSquare = before.get(cap.to);
      if (!pieceOnSquare || pieceOnSquare.color !== moverColor) continue;
      const capVal = SACRIFICE_PIECE_VALUE[cap.captured!] ?? 0;
      if (capVal <= capturedVal) continue;
      if (!before.isAttacked(cap.to, oppColor)) {
        return true;
      }
    }

    return false;
  } catch {
    return false;
  }
}

export function estimatePerformanceElo(
  accuracy: number,
  counts: Record<MoveClassification, number>,
  totalMoves: number
): number {
  const clampedAcc = Math.max(0, Math.min(100, accuracy));
  // Smooth calibrated curve: 50% -> ~800, 70% -> ~1300, 85% -> ~1850, 95% -> ~2400
  let raw = 450 + Math.pow(clampedAcc / 100, 2.2) * 2250;

  if (totalMoves > 0) {
    const blunderPenalty = Math.min(350, counts.blunder * 75);
    const mistakePenalty = Math.min(180, counts.mistake * 25);
    raw -= blunderPenalty + mistakePenalty;

    if (totalMoves < 8) {
      const weight = totalMoves / 8;
      raw = raw * weight + 1200 * (1 - weight);
    }
  }

  const rounded = Math.round(raw / 50) * 50;
  return Math.max(400, Math.min(2800, rounded));
}

export function classifyMove(params: {
  winLoss: number;
  winBeforeMover: number;
  winAfterMover?: number;
  playedUci: string;
  bestMoveUci: string | null;
  isCaptureOrCheck: boolean;
  isSacrifice?: boolean;
}): MoveClassification {
  const {
    winLoss,
    winBeforeMover,
    winAfterMover,
    playedUci,
    bestMoveUci,
    isCaptureOrCheck,
    isSacrifice = false,
  } = params;

  const matchesBest = bestMoveUci !== null && playedUci === bestMoveUci;
  if (matchesBest || winLoss <= 0.5) {
    if (
      isSacrifice &&
      winBeforeMover >= 30 &&
      winBeforeMover <= 88 &&
      (winAfterMover ?? winBeforeMover) >= 55
    ) {
      return 'brilliant';
    }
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
    brilliant: 0,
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

    const isSacrifice =
      (before.bestMoveUci === move.uci || winLoss <= 0.5) &&
      isMaterialSacrifice(fenBefore, move.fenAfter, move);

    const classification = classifyMove({
      winLoss,
      winBeforeMover,
      winAfterMover: winAfterMover,
      playedUci: move.uci,
      bestMoveUci: before.bestMoveUci,
      isCaptureOrCheck,
      isSacrifice,
    });

    const bestMoveSan =
      before.bestMoveUci && before.bestMoveUci !== move.uci
        ? uciToSan(fenBefore, before.bestMoveUci)
        : null;

    const isKeyMoment =
      classification === 'brilliant' ||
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
      fenBefore,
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

  const whiteAccuracy = avg(whiteAccs);
  const blackAccuracy = avg(blackAccs);

  return {
    moves: reviewedMoves,
    evalPoints,
    white: {
      accuracy: whiteAccuracy,
      estimatedElo: estimatePerformanceElo(
        whiteAccuracy,
        whiteCounts,
        whiteAccs.length
      ),
      counts: whiteCounts,
    },
    black: {
      accuracy: blackAccuracy,
      estimatedElo: estimatePerformanceElo(
        blackAccuracy,
        blackCounts,
        blackAccs.length
      ),
      counts: blackCounts,
    },
  };
}
