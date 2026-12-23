import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import {
  parseChessComPuzzleResponse,
  parseLichessPuzzleResponse,
} from '../game/puzzleApi';
import {
  OFFLINE_PUZZLES,
  computePuzzleEloDelta,
  decodePuzzlePack,
  filterPuzzles,
  pickNextAdaptivePuzzle,
} from '../game/puzzles';

describe('offline puzzles', () => {
  it('validates every classic puzzle FEN and confirms all solution moves are legal', () => {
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

describe('10k CC0 puzzle pack & helpers', () => {
  it('loads and validates stratified sample of public/puzzles/pack.json', () => {
    const raw = JSON.parse(
      readFileSync(resolve(__dirname, '../../public/puzzles/pack.json'), 'utf8')
    );
    const pack = decodePuzzlePack(raw);
    expect(pack.length).toBeGreaterThanOrEqual(5000);

    // Check 300 evenly distributed puzzles for valid FEN + legal solution moves
    const step = Math.max(1, Math.floor(pack.length / 300));
    for (let i = 0; i < pack.length; i += step) {
      const p = pack[i];
      const chess = new Chess(p.fen);
      expect(p.solution.length % 2).toBe(1);
      for (const uci of p.solution) {
        const move = chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci[4] as 'q' | 'r' | 'b' | 'n' | undefined,
        });
        expect(move).not.toBeNull();
      }
    }
  });

  it('computes Elo deltas, filters by theme/band, and picks adaptive puzzles', () => {
    expect(computePuzzleEloDelta(1200, 1400, true, false)).toBeGreaterThan(15);
    expect(computePuzzleEloDelta(1400, 1000, false, false)).toBeLessThan(-15);
    expect(computePuzzleEloDelta(1200, 1200, true, false)).toBeGreaterThan(0);

    const pool = [...OFFLINE_PUZZLES];
    const forks = filterPuzzles(pool, { theme: 'fork' });
    expect(forks.some((p) => p.id === 'royal-fork')).toBe(true);
    expect(forks.every((p) => p.themes?.includes('fork'))).toBe(true);

    const band = filterPuzzles(pool, { ratingBand: '1100-1500' });
    expect(band.every((p) => p.rating >= 1100 && p.rating <= 1500)).toBe(true);

    const picked = pickNextAdaptivePuzzle(pool, 1250, new Set(['back-rank-1']), 150);
    expect(picked).not.toBeNull();
    expect(picked?.rating).toBeGreaterThanOrEqual(1100);
    expect(picked?.rating).toBeLessThanOrEqual(1400);
  });

  it('parses Chess.com and Lichess (daily + batch mix) puzzle API payloads', () => {
    const cc = parseChessComPuzzleResponse({
      title: 'Test Mate',
      url: 'https://www.chess.com/daily/2026-12-23',
      publish_time: 123456,
      fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
      pgn: '[FEN "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1"]\n\n1. Rd8# 1-0',
    });
    expect(cc).not.toBeNull();
    expect(cc?.source).toBe('chesscom');
    expect(cc?.solution).toEqual(['d1d8']);

    const liDaily = parseLichessPuzzleResponse({
      puzzle: {
        id: 'abc12',
        rating: 1750,
        solution: ['g3e3', 'e6e3', 'f2e3'],
        themes: ['endgame', 'advantage'],
        fen: '4r3/pp6/3pq1pk/1Q5p/8/6R1/PPP2PP1/6K1 w - - 1 1',
        lastMove: 'g7h6',
      },
    });
    expect(liDaily).not.toBeNull();
    expect(liDaily?.id).toBe('li-abc12');
    expect(liDaily?.setupMove).toBe('g7h6');
    expect(liDaily?.source).toBe('lichess');

    const liMix = parseLichessPuzzleResponse({
      game: {
        pgn: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7',
      },
      puzzle: {
        id: 'mix99',
        rating: 1420,
        solution: ['e8f7', 'd1f3'],
        themes: ['sacrifice', 'fork'],
        initialPly: 10,
      },
    });
    expect(liMix).not.toBeNull();
    expect(liMix?.setupMove).toBe('g5f7');
    expect(liMix?.solution).toEqual(['e8f7', 'd1f3']);
  });
});
