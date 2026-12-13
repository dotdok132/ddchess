import { describe, expect, it } from 'vitest';
import {
  getBotSearchConfig,
  getEloDescription,
  getEloLabel,
  selectSuboptimalMove,
} from '../engine/eloConfig';
import type { ParsedInfoLine } from '../engine/uciParser';

describe('eloConfig', () => {
  it('maps 300-3000 Elo across calibration modes', () => {
    const beginner = getBotSearchConfig(300, 1320, 3190);
    expect(beginner.mode).toBe('suboptimal-multipv');
    expect(beginner.multipv).toBeGreaterThanOrEqual(5);
    expect(beginner.randomBlunderChance).toBeGreaterThan(0);

    const club = getBotSearchConfig(1200, 1320, 3190);
    expect(club.mode).toBe('suboptimal-multipv');
    expect(club.randomBlunderChance).toBe(0);

    const mid = getBotSearchConfig(1800, 1320, 3190);
    expect(mid.mode).toBe('uci-elo');
    expect(mid.uciElo).toBe(1800);

    const gm = getBotSearchConfig(3000, 1320, 3190);
    expect(gm.mode).toBe('full-strength');
  });

  it('provides Russian labels across tiers', () => {
    expect(getEloLabel(350)).toBe('Новичок');
    expect(getEloLabel(1600)).toBe('Разрядник');
    expect(getEloLabel(3000)).toBe('Гроссмейстер');
    expect(getEloDescription(400)).toContain('ошибается');
    expect(getEloDescription(3000)).toContain('Stockfish');
  });

  it('selects legal moves and favors stronger moves at higher Elo', () => {
    const candidates: ParsedInfoLine[] = [
      { depth: 6, multipv: 1, score: { type: 'cp', value: 250 }, pv: ['e2e4'] },
      { depth: 6, multipv: 2, score: { type: 'cp', value: 40 }, pv: ['d2d4'] },
      { depth: 6, multipv: 3, score: { type: 'cp', value: -350 }, pv: ['h2h4'] },
    ];
    const legalMoves = ['e2e4', 'd2d4', 'h2h4', 'g1f3'];

    const lowCfg = getBotSearchConfig(400, 1320, 3190);
    const highCfg = getBotSearchConfig(1250, 1320, 3190);

    let lowTopCount = 0;
    let highTopCount = 0;
    // Deterministic PRNG sequence
    let seed = 1;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let i = 0; i < 200; i++) {
      const mLow = selectSuboptimalMove(candidates, legalMoves, lowCfg, rng);
      expect(legalMoves).toContain(mLow);
      if (mLow === 'e2e4') lowTopCount++;

      const mHigh = selectSuboptimalMove(candidates, legalMoves, highCfg, rng);
      expect(legalMoves).toContain(mHigh);
      if (mHigh === 'e2e4') highTopCount++;
    }

    expect(highTopCount).toBeGreaterThan(lowTopCount);
  });
});
