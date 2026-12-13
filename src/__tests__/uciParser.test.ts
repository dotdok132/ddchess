import { describe, expect, it } from 'vitest';
import {
  normalizeScoreToWhite,
  parseBestMove,
  parseInfoLine,
  parseUciOption,
} from '../engine/uciParser';

describe('uciParser', () => {
  it('parses UCI_Elo spin option bounds', () => {
    const opt = parseUciOption(
      'option name UCI_Elo type spin default 1320 min 1320 max 3190'
    );
    expect(opt).toEqual({
      name: 'UCI_Elo',
      defaultValue: 1320,
      min: 1320,
      max: 3190,
    });
  });

  it('parses info line with centipawn score and multipv', () => {
    const info = parseInfoLine(
      'info depth 12 seldepth 17 multipv 2 score cp -45 nodes 12345 nps 50000 time 240 pv e2e4 e7e5 g1f3'
    );
    expect(info).toEqual({
      depth: 12,
      seldepth: 17,
      multipv: 2,
      score: { type: 'cp', value: -45 },
      pv: ['e2e4', 'e7e5', 'g1f3'],
    });
  });

  it('parses mate score and ignores upperbound/lowerbound', () => {
    const mateInfo = parseInfoLine(
      'info depth 10 seldepth 12 multipv 1 score mate 3 nodes 999 pv d1h5 g7g6 h5e5'
    );
    expect(mateInfo?.score).toEqual({ type: 'mate', value: 3 });

    const boundInfo = parseInfoLine(
      'info depth 10 multipv 1 score cp 120 upperbound nodes 999 pv e2e4'
    );
    expect(boundInfo).toBeNull();
  });

  it('parses bestmove with and without ponder', () => {
    expect(parseBestMove('bestmove e2e4 ponder e7e5')).toEqual({
      bestMove: 'e2e4',
      ponder: 'e7e5',
    });
    expect(parseBestMove('bestmove a7a8q')).toEqual({
      bestMove: 'a7a8q',
      ponder: undefined,
    });
    expect(parseBestMove('bestmove (none)')).toBeNull();
  });

  it('normalizes score to White perspective', () => {
    expect(normalizeScoreToWhite({ type: 'cp', value: 150 }, 'w')).toEqual({
      type: 'cp',
      value: 150,
    });
    expect(normalizeScoreToWhite({ type: 'cp', value: 150 }, 'b')).toEqual({
      type: 'cp',
      value: -150,
    });
    expect(normalizeScoreToWhite({ type: 'mate', value: -2 }, 'b')).toEqual({
      type: 'mate',
      value: 2,
    });
  });
});
