import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import type { MoveRecord } from '../game/types';
import {
  buildGameReviewReport,
  computeMoveAccuracy,
  scoreToWinPercentWhite,
  uciToSan,
  type PositionAnalysis,
} from '../review/reviewClassifier';

function playMoves(uciList: string[]): MoveRecord[] {
  const chess = new Chess();
  const records: MoveRecord[] = [];
  for (const uci of uciList) {
    const move = chess.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
    });
    records.push({
      ply: records.length + 1,
      san: move.san,
      uci: `${move.from}${move.to}`,
      from: move.from,
      to: move.to,
      color: move.color,
      piece: move.piece,
      captured: move.captured,
      fenAfter: chess.fen(),
    });
  }
  return records;
}

describe('gameReview classifier', () => {
  it('computes bounded winning percentages and move accuracy', () => {
    expect(scoreToWinPercentWhite({ type: 'cp', value: 0 })).toBeCloseTo(50, 1);
    expect(scoreToWinPercentWhite({ type: 'mate', value: 1 })).toBe(100);
    expect(scoreToWinPercentWhite({ type: 'mate', value: -2 })).toBe(0);

    expect(computeMoveAccuracy(0)).toBe(100);
    expect(computeMoveAccuracy(5)).toBeGreaterThan(75);
    expect(computeMoveAccuracy(35)).toBeLessThan(25);
  });

  it('converts UCI best moves to SAN accurately', () => {
    const startFen = new Chess().fen();
    expect(uciToSan(startFen, 'e2e4')).toBe('e4');
    expect(uciToSan(startFen, 'g1f3')).toBe('Nf3');
    expect(uciToSan(startFen, null)).toBeNull();
  });

  it('classifies best moves, inaccuracies, mistakes, and blunders and aggregates side stats', () => {
    const moves = playMoves(['e2e4', 'e7e5', 'd1h5', 'g7g6']);
    const analyses: PositionAnalysis[] = [
      { score: { type: 'cp', value: 20 }, bestMoveUci: 'e2e4' }, // start -> White plays e4 (best)
      { score: { type: 'cp', value: 25 }, bestMoveUci: 'e7e5' }, // after e4 -> Black plays e5 (best)
      { score: { type: 'cp', value: 25 }, bestMoveUci: 'g1f3' }, // after e5 -> White plays Qh5 (inaccuracy: drops to -60)
      { score: { type: 'cp', value: -75 }, bestMoveUci: 'b8c6' }, // after Qh5 -> Black plays g6?? (blunder: +450 for White!)
      { score: { type: 'cp', value: 450 }, bestMoveUci: null },
    ];

    const report = buildGameReviewReport(moves, analyses);
    expect(report.moves).toHaveLength(4);
    expect(report.evalPoints).toHaveLength(5);

    expect(report.moves[0].classification).toBe('best');
    expect(report.moves[1].classification).toBe('best');
    expect(report.moves[2].classification).toBe('inaccuracy');
    expect(report.moves[2].bestMoveSan).toBe('Nf3');
    expect(report.moves[2].isKeyMoment).toBe(true);

    expect(report.moves[3].classification).toBe('blunder');
    expect(report.moves[3].bestMoveSan).toBe('Nc6');
    expect(report.moves[3].isKeyMoment).toBe(true);

    expect(report.white.counts.best).toBe(1);
    expect(report.white.counts.inaccuracy).toBe(1);
    expect(report.black.counts.best).toBe(1);
    expect(report.black.counts.blunder).toBe(1);
    expect(report.white.accuracy).toBeGreaterThan(report.black.accuracy);
  });
});
