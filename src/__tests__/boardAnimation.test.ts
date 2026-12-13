import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import {
  computeBoardTransition,
  squareToGridPos,
} from '../components/boardAnimation';
import type { MoveRecord } from '../game/types';

function makeMoveRecord(chess: Chess, from: string, to: string, ply: number): {
  prevFen: string;
  move: MoveRecord;
} {
  const prevFen = chess.fen();
  const result = chess.move({ from, to });
  return {
    prevFen,
    move: {
      ply,
      san: result.san,
      uci: `${result.from}${result.to}${result.promotion ?? ''}`,
      from: result.from,
      to: result.to,
      color: result.color,
      piece: result.piece,
      captured: result.captured,
      fenAfter: chess.fen(),
    },
  };
}

describe('boardAnimation', () => {
  it('maps squares to 0..7 grid coordinates for both orientations', () => {
    expect(squareToGridPos('a8', 'w')).toEqual({ col: 0, row: 0 });
    expect(squareToGridPos('h1', 'w')).toEqual({ col: 7, row: 7 });
    expect(squareToGridPos('e4', 'w')).toEqual({ col: 4, row: 4 });

    expect(squareToGridPos('a8', 'b')).toEqual({ col: 7, row: 7 });
    expect(squareToGridPos('h1', 'b')).toEqual({ col: 0, row: 0 });
    expect(squareToGridPos('e4', 'b')).toEqual({ col: 3, row: 3 });
  });

  it('animates normal forward move and skips primary piece when dragged', () => {
    const chess = new Chess();
    const { prevFen, move } = makeMoveRecord(chess, 'e2', 'e4', 1);

    const anim = computeBoardTransition({
      prevFen,
      prevViewIndex: 0,
      prevLastMove: null,
      nextFen: move.fenAfter,
      nextViewIndex: 1,
      nextLastMove: move,
      id: 1,
    });
    expect(anim?.pieces).toHaveLength(1);
    expect(anim?.pieces[0]).toMatchObject({
      color: 'w',
      type: 'p',
      from: 'e2',
      to: 'e4',
    });

    const skippedAnim = computeBoardTransition({
      prevFen,
      prevViewIndex: 0,
      prevLastMove: null,
      nextFen: move.fenAfter,
      nextViewIndex: 1,
      nextLastMove: move,
      skipMoveUci: 'e2e4',
      id: 2,
    });
    expect(skippedAnim).toBeNull();
  });

  it('animates both king and rook on castling, and animates rook even if king dragged', () => {
    const chess = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    const { prevFen, move } = makeMoveRecord(chess, 'e1', 'g1', 1);

    const anim = computeBoardTransition({
      prevFen,
      prevViewIndex: 0,
      prevLastMove: null,
      nextFen: move.fenAfter,
      nextViewIndex: 1,
      nextLastMove: move,
      id: 3,
    });
    expect(anim?.pieces).toHaveLength(2);
    expect(anim?.pieces[0]).toMatchObject({ type: 'k', from: 'e1', to: 'g1' });
    expect(anim?.pieces[1]).toMatchObject({ type: 'r', from: 'h1', to: 'f1' });

    const draggedKingAnim = computeBoardTransition({
      prevFen,
      prevViewIndex: 0,
      prevLastMove: null,
      nextFen: move.fenAfter,
      nextViewIndex: 1,
      nextLastMove: move,
      skipMoveUci: 'e1g1',
      id: 4,
    });
    expect(draggedKingAnim?.pieces).toHaveLength(1);
    expect(draggedKingAnim?.pieces[0]).toMatchObject({
      type: 'r',
      from: 'h1',
      to: 'f1',
    });
  });

  it('creates captured ghost for normal capture and en passant', () => {
    // Normal capture
    const normalChess = new Chess('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1');
    const normal = makeMoveRecord(normalChess, 'e4', 'd5', 1);
    const normalAnim = computeBoardTransition({
      prevFen: normal.prevFen,
      prevViewIndex: 0,
      prevLastMove: null,
      nextFen: normal.move.fenAfter,
      nextViewIndex: 1,
      nextLastMove: normal.move,
      id: 5,
    });
    expect(normalAnim?.capturedGhost).toMatchObject({
      color: 'b',
      type: 'p',
      square: 'd5',
    });

    // En passant capture (pawn captured on d5 while moving to d6)
    const epChess = new Chess('rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3');
    const ep = makeMoveRecord(epChess, 'e5', 'd6', 5);
    const epAnim = computeBoardTransition({
      prevFen: ep.prevFen,
      prevViewIndex: 4,
      prevLastMove: null,
      nextFen: ep.move.fenAfter,
      nextViewIndex: 5,
      nextLastMove: ep.move,
      id: 6,
    });
    expect(epAnim?.capturedGhost).toMatchObject({
      color: 'b',
      type: 'p',
      square: 'd5',
    });
  });

  it('animates 1-ply backward rewind and skips multi-ply jumps', () => {
    const chess = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    const { prevFen, move } = makeMoveRecord(chess, 'e1', 'c1', 1);

    const rewindAnim = computeBoardTransition({
      prevFen: move.fenAfter,
      prevViewIndex: 1,
      prevLastMove: move,
      nextFen: prevFen,
      nextViewIndex: 0,
      nextLastMove: null,
      id: 7,
    });
    expect(rewindAnim?.pieces).toHaveLength(2);
    expect(rewindAnim?.pieces[0]).toMatchObject({ type: 'k', from: 'c1', to: 'e1' });
    expect(rewindAnim?.pieces[1]).toMatchObject({ type: 'r', from: 'd1', to: 'a1' });

    const jumpAnim = computeBoardTransition({
      prevFen: move.fenAfter,
      prevViewIndex: 5,
      prevLastMove: move,
      nextFen: prevFen,
      nextViewIndex: 0,
      nextLastMove: null,
      id: 8,
    });
    expect(jumpAnim).toBeNull();
  });
});
