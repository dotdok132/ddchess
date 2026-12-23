import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import type { MoveRecord } from '../game/types';
import { explainReviewedMove, pvToSanLine } from '../review/coachExplainer';

function makeMove(fen: string, from: string, to: string, ply = 1): {
  fenBefore: string;
  fenAfter: string;
  record: MoveRecord;
} {
  const chess = new Chess(fen);
  const res = chess.move({ from, to });
  return {
    fenBefore: fen,
    fenAfter: chess.fen(),
    record: {
      ply,
      san: res.san,
      uci: `${res.from}${res.to}${res.promotion ?? ''}`,
      from: res.from,
      to: res.to,
      color: res.color,
      piece: res.piece,
      captured: res.captured,
      fenAfter: chess.fen(),
    },
  };
}

describe('coachExplainer', () => {
  it('explains hanging a pawn when developing the knight was best', () => {
    // Black queen on d8, Black pawn on e5? Let's set White pawn on e4 attacked by Black queen on d5,
    // White plays a2-a3 instead of g1-f3 (developing knight), Black takes Qd5xe4.
    const fen = '4k3/8/8/3q4/4P3/8/PPPP1PPP/RNBQKBNR w KQ - 0 1';
    const { fenBefore, fenAfter, record } = makeMove(fen, 'a2', 'a3', 5);

    const text = explainReviewedMove({
      fenBefore,
      fenAfter,
      playedMove: record,
      classification: 'mistake',
      evalBefore: { type: 'cp', value: 20 },
      evalAfter: { type: 'cp', value: -140 },
      bestMoveUci: 'g1f3',
      bestMoveSan: 'Nf3',
      refutationPv: ['d5e4'],
    });

    expect(text).toContain('зевнул пешку на e4');
    expect(text).toContain('вывести коня на f3');
  });

  it('explains moving a queen straight under capture while castling was best', () => {
    const fenDefended = '4k2r/8/2p5/3p4/8/8/3Q4/R3K2R w KQ - 0 1';
    const { fenBefore, fenAfter, record } = makeMove(fenDefended, 'd2', 'd5', 9);

    const text = explainReviewedMove({
      fenBefore,
      fenAfter,
      playedMove: record,
      classification: 'blunder',
      evalBefore: { type: 'cp', value: 10 },
      evalAfter: { type: 'cp', value: -880 },
      bestMoveUci: 'e1g1',
      bestMoveSan: 'O-O',
      refutationPv: ['c6d5'],
    });

    expect(text).toContain('подставил ферзя на d5');
    expect(text).toContain('рокировку (O-O)');
  });

  it('explains walking into forced mate', () => {
    const fen = 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2';
    // Even before Qh4#, suppose White played g2g4 on previous move
    const beforeG4 = 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2';
    const { fenBefore, fenAfter, record } = makeMove(beforeG4, 'g2', 'g4', 3);

    const text = explainReviewedMove({
      fenBefore,
      fenAfter,
      playedMove: record,
      classification: 'blunder',
      evalBefore: { type: 'cp', value: -50 },
      evalAfter: { type: 'mate', value: -1 },
      bestMoveUci: 'd2d4',
      bestMoveSan: 'd4',
      refutationPv: ['d8h4'],
    });

    expect(text).toContain('мат');
    expect(text).toContain('Qh4#');
    expect(text).toContain('занять центр пешкой');
    expect(fen).toBeTruthy();
  });

  it('converts refutation PV UCI moves to SAN and describes strong moves', () => {
    const startFen = new Chess().fen();
    const line = pvToSanLine(startFen, ['e2e4', 'e7e5', 'g1f3'], 4);
    expect(line).toEqual(['e4', 'e5', 'Nf3']);

    const { fenBefore, fenAfter, record } = makeMove(startFen, 'g1', 'f3', 1);
    const positive = explainReviewedMove({
      fenBefore,
      fenAfter,
      playedMove: record,
      classification: 'best',
      evalBefore: { type: 'cp', value: 20 },
      evalAfter: { type: 'cp', value: 25 },
      bestMoveUci: 'g1f3',
      bestMoveSan: null,
      refutationPv: ['e7e5'],
    });

    expect(positive).toContain('конь выходит на активную позицию f3');

    const brilliant = explainReviewedMove({
      fenBefore: startFen,
      fenAfter,
      playedMove: record,
      classification: 'brilliant',
      evalBefore: { type: 'cp', value: 40 },
      evalAfter: { type: 'cp', value: 320 },
      bestMoveUci: 'g1f3',
      bestMoveSan: null,
      refutationPv: [],
      locale: 'en',
    });
    expect(brilliant.toLowerCase()).toContain('brilliant');
  });
});
