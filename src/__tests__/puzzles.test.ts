import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { OFFLINE_PUZZLES } from '../game/puzzles';

describe('offline puzzles', () => {
  it('validates every puzzle FEN and confirms all solution moves are legal', () => {
    for (const puzzle of OFFLINE_PUZZLES) {
      const chess = new Chess(puzzle.fen);
      expect(puzzle.solution.length).toBeGreaterThan(0);

      for (const uci of puzzle.solution) {
        const from = uci.slice(0, 2);
        const to = uci.slice(2, 4);
        const promotion = uci[4] as 'q' | 'r' | 'b' | 'n' | undefined;
        const move = chess.move({ from, to, promotion });
        expect(move).not.toBeNull();
      }
    }
  });

  it('ends mate puzzles in checkmate', () => {
    const mateIds = new Set([
      'back-rank-1',
      'scholars-mate',
      'arabian-mate',
      'smothered-1',
      'rook-roller-2',
      'double-rook-e8',
      'philidor-legacy',
    ]);

    for (const puzzle of OFFLINE_PUZZLES) {
      if (!mateIds.has(puzzle.id)) continue;
      const chess = new Chess(puzzle.fen);
      for (const uci of puzzle.solution) {
        chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci[4] as 'q' | 'r' | 'b' | 'n' | undefined,
        });
      }
      expect(chess.isCheckmate()).toBe(true);
    }
  });
});
