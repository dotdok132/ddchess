import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import {
  BOT_ROSTER,
  CUSTOM_BOT_ID,
  DEFAULT_BOT_ID,
  resolveBotProfile,
} from '../engine/bots';
import { analyzePositionStatus, buildPgn } from '../game/chessHelpers';

describe('bots roster', () => {
  it('has unique IDs, avatars, and ascending Elo ratings within 300..3000', () => {
    const ids = new Set<string>();
    let prevElo = 0;

    for (const bot of BOT_ROSTER) {
      expect(ids.has(bot.id)).toBe(false);
      ids.add(bot.id);
      expect(bot.avatar).toBeTruthy();
      expect(bot.elo).toBeGreaterThanOrEqual(300);
      expect(bot.elo).toBeLessThanOrEqual(3000);
      expect(bot.elo).toBeGreaterThan(prevElo);
      prevElo = bot.elo;
    }

    const names = BOT_ROSTER.map((b) => b.name);
    expect(names).toContain('Муравей');
    expect(names).toContain('Лягушка');
    expect(names).toContain('Мартин');
    expect(names).toContain('Хакер');
    expect(names).toContain('Бобби Фишер');
    expect(names).toContain('Хикару Накамура');
    expect(names).toContain('Магнус Карлсен');
    expect(names).toContain('Stockfish 19');
  });

  it('resolves named bots and clamps custom Elo rating', () => {
    const defaultBot = resolveBotProfile(DEFAULT_BOT_ID, 1500);
    expect(defaultBot.name).toBe('Мартин');
    expect(defaultBot.elo).toBe(700);

    const lowCustom = resolveBotProfile(CUSTOM_BOT_ID, 120);
    expect(lowCustom.isCustom).toBe(true);
    expect(lowCustom.elo).toBe(300);

    const highCustom = resolveBotProfile(CUSTOM_BOT_ID, 4200);
    expect(highCustom.elo).toBe(3000);
  });

  it('writes the selected bot name into PGN headers', () => {
    const status = analyzePositionStatus(new Chess());
    const pgn = buildPgn([], 'w', 500, status, 'Лягушка');
    expect(pgn).toContain('[Black "Лягушка (500)"]');
  });
});
