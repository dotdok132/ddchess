import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import type { MoveRecord } from '../game/types';
import {
  buildGameReviewReport,
  computeMoveAccuracy,
  estimatePerformanceElo,
  isMaterialSacrifice,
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
    expect(report.white.estimatedElo).toBeGreaterThanOrEqual(400);
    expect(report.white.estimatedElo).toBeLessThanOrEqual(2800);
    expect(report.moves[3].fenBefore).toBeTruthy();
  });

  it('detects brilliant sacrifices and calibrates performance Elo', () => {
    // Classic piece sacrifice: White rook moves onto a pawn-attacked square winning the attack
    const fen = '6k1/5ppp/8/8/8/2p5/5PPP/3R2K1 w - - 0 1';
    const chess = new Chess(fen);
    const m = chess.move({ from: 'd1', to: 'd3' });
    const record: MoveRecord = {
      ply: 1,
      san: m.san,
      uci: 'd1d3',
      from: 'd1',
      to: 'd3',
      color: 'w',
      piece: 'r',
      fenAfter: chess.fen(),
    };
    // Move rook straight onto c3? Better: rook d1->d3 isn't attacked by c3 pawn (c3 attacks d2/b2). Use d2!
    const chess2 = new Chess(fen);
    const m2 = chess2.move({ from: 'd1', to: 'd2' });
    const sacRecord: MoveRecord = {
      ply: 1,
      san: m2.san,
      uci: 'd1d2',
      from: 'd1',
      to: 'd2',
      color: 'w',
      piece: 'r',
      fenAfter: chess2.fen(),
    };
    expect(isMaterialSacrifice(fen, sacRecord.fenAfter, sacRecord)).toBe(true);
    expect(isMaterialSacrifice(fen, record.fenAfter, record)).toBe(false);

    const report = buildGameReviewReport(
      [sacRecord],
      [
        { score: { type: 'cp', value: 80 }, bestMoveUci: 'd1d2' },
        { score: { type: 'cp', value: 450 }, bestMoveUci: null },
      ],
      'en',
      fen
    );
    expect(report.moves[0].classification).toBe('brilliant');
    expect(report.moves[0].isKeyMoment).toBe(true);

    expect(
      estimatePerformanceElo(
        96,
        {
          brilliant: 1,
          great: 1,
          best: 10,
          excellent: 2,
          good: 0,
          inaccuracy: 0,
          mistake: 0,
          blunder: 0,
        },
        14
      )
    ).toBeGreaterThan(2200);
    expect(
      estimatePerformanceElo(
        45,
        {
          brilliant: 0,
          great: 0,
          best: 1,
          excellent: 1,
          good: 2,
          inaccuracy: 3,
          mistake: 3,
          blunder: 4,
        },
        14
      )
    ).toBeLessThan(1000);
  });
});
