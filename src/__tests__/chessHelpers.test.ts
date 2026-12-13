import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import {
  analyzePositionStatus,
  buildPgn,
  evalToWhitePercent,
  formatEvalText,
  getCapturedAndMaterial,
  isPromotionMove,
} from '../game/chessHelpers';
import type { MoveRecord } from '../game/types';

describe('chessHelpers', () => {
  it('validates castling, en passant, and pawn promotion via chess.js', () => {
    // Castling (White kingside)
    const castleChess = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    const castleMove = castleChess.move({ from: 'e1', to: 'g1' });
    expect(castleMove?.san).toBe('O-O');

    // En passant
    const epChess = new Chess('rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3');
    const epMove = epChess.move({ from: 'e5', to: 'd6' });
    expect(epMove?.captured).toBe('p');
    expect(epMove?.flags).toContain('e');

    // Promotion detection & execution
    const promoFen = '4k3/P7/8/8/8/8/8/4K3 w - - 0 1';
    expect(isPromotionMove(promoFen, 'a7', 'a8')).toBe(true);
    expect(isPromotionMove(promoFen, 'e1', 'e2')).toBe(false);
    const promoChess = new Chess(promoFen);
    const promoMove = promoChess.move({ from: 'a7', to: 'a8', promotion: 'q' });
    expect(promoMove?.promotion).toBe('q');
  });

  it('detects checkmate and stalemate accurately', () => {
    const foolMate = new Chess();
    foolMate.move('f3');
    foolMate.move('e5');
    foolMate.move('g4');
    foolMate.move('Qh4#');
    const mateInfo = analyzePositionStatus(foolMate);
    expect(mateInfo.status).toBe('checkmate');
    expect(mateInfo.winner).toBe('b');
    expect(mateInfo.kingSquareInCheck).toBe('e1');

    const stalemateInfo = analyzePositionStatus('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
    expect(stalemateInfo.status).toBe('stalemate');
    expect(stalemateInfo.winner).toBeNull();
  });

  it('computes captured pieces and net material advantage', () => {
    // White has an extra queen and rook missing from black
    const fen = '4k3/8/8/8/8/8/PPPPPPPP/RNBQKBNR w KQ - 0 1';
    const summary = getCapturedAndMaterial(fen);
    expect(summary.capturedByWhite).toContain('q');
    expect(summary.capturedByWhite).toContain('r');
    expect(summary.capturedByBlack).toEqual([]);
    expect(summary.materialDiff).toBe(39);
  });

  it('maps eval bar percentages and formats scores', () => {
    expect(evalToWhitePercent({ type: 'cp', value: 0 })).toBeCloseTo(50, 1);
    expect(evalToWhitePercent({ type: 'cp', value: 500 })).toBeGreaterThan(80);
    expect(evalToWhitePercent({ type: 'mate', value: 2 })).toBe(100);
    expect(evalToWhitePercent({ type: 'mate', value: -1 })).toBe(0);

    expect(formatEvalText({ type: 'cp', value: 145 })).toBe('+1.5');
    expect(formatEvalText({ type: 'cp', value: -80 })).toBe('-0.8');
    expect(formatEvalText({ type: 'cp', value: 0 })).toBe('0.0');
    expect(formatEvalText({ type: 'mate', value: 3 })).toBe('+M3');
    expect(formatEvalText({ type: 'mate', value: -2 })).toBe('-M2');
  });

  it('builds PGN with headers and numbered moves', () => {
    const chess = new Chess();
    const moves: MoveRecord[] = [];
    for (const [from, to] of [
      ['e2', 'e4'],
      ['e7', 'e5'],
      ['g1', 'f3'],
    ] as const) {
      const m = chess.move({ from, to });
      moves.push({
        ply: moves.length + 1,
        san: m.san,
        uci: `${m.from}${m.to}`,
        from: m.from,
        to: m.to,
        color: m.color,
        piece: m.piece,
        fenAfter: chess.fen(),
      });
    }

    const status = analyzePositionStatus(chess);
    const pgn = buildPgn(moves, 'w', 1500, status);
    expect(pgn).toContain('[White "Игрок"]');
    expect(pgn).toContain('[Black "Stockfish (1500)"]');
    expect(pgn).toContain('1. e4 e5 2. Nf3');
  });
});
