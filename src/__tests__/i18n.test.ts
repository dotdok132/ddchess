import { Chess, DEFAULT_POSITION } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { BOT_ROSTER, BOT_TIERS, CUSTOM_BOT_ID, resolveBotProfile } from '../engine/bots';
import type { BotReactionEvent } from '../engine/botPersonality';
import { analyzePositionStatus } from '../game/chessHelpers';
import { OFFLINE_PUZZLES } from '../game/puzzles';
import type { MoveRecord } from '../game/types';
import {
  UI_STRINGS,
  detectInitialLocale,
  localizeBot,
  localizeBotReaction,
  localizeClassification,
  localizeGameStatus,
  localizePuzzle,
  localizeTierLabel,
  type TranslationKey,
} from '../i18n/translations';
import { LOCALES, type Locale } from '../i18n/types';
import { explainReviewedMove } from '../review/coachExplainer';

const ALL_LOCALES: Locale[] = LOCALES.map((l) => l.code);

const REACTION_EVENTS: BotReactionEvent[] = [
  'opening',
  'botCapture',
  'botLostMajor',
  'botCheck',
  'playerCheck',
  'botCastle',
  'promotion',
  'win',
  'loss',
  'draw',
];

describe('i18n system (ru / uk / en / tok)', () => {
  it('defines non-empty UI strings for every key across all locales', () => {
    const keys = Object.keys(UI_STRINGS.ru) as TranslationKey[];
    expect(keys.length).toBeGreaterThan(80);

    for (const locale of ALL_LOCALES) {
      for (const key of keys) {
        expect(UI_STRINGS[locale][key]).toBeTruthy();
        expect(UI_STRINGS[locale][key].trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('detects initial locale from browser language accurately', () => {
    expect(detectInitialLocale('uk-UA')).toBe('uk');
    expect(detectInitialLocale('ru-RU')).toBe('ru');
    expect(detectInitialLocale('tok')).toBe('tok');
    expect(detectInitialLocale('tok-001')).toBe('tok');
    expect(detectInitialLocale('en-US')).toBe('en');
    expect(detectInitialLocale('de-DE')).toBe('en');
    expect(detectInitialLocale(undefined)).toBe('en');
  });

  it('localizes all 12 bots, tiers, puzzles, statuses, and classifications', () => {
    const bots = [...BOT_ROSTER, resolveBotProfile(CUSTOM_BOT_ID, 1500)];
    expect(bots.length).toBe(12);

    const status = analyzePositionStatus(new Chess());

    for (const locale of ALL_LOCALES) {
      for (const tier of BOT_TIERS) {
        expect(localizeTierLabel(tier.id, locale).trim().length).toBeGreaterThan(0);
      }

      for (const bot of bots) {
        const loc = localizeBot(bot, locale);
        expect(loc.name.length).toBeGreaterThan(1);
        expect(loc.bio.length).toBeGreaterThan(4);
        expect(loc.quote.length).toBeGreaterThan(4);
        expect(loc.styleName.length).toBeGreaterThan(2);
        expect(loc.traits.length).toBeGreaterThanOrEqual(2);

        for (const ev of REACTION_EVENTS) {
          expect(localizeBotReaction(bot.id, ev, locale, 0).length).toBeGreaterThan(2);
        }
      }

      for (const puzzle of OFFLINE_PUZZLES) {
        const pLoc = localizePuzzle(puzzle, locale);
        expect(pLoc.title.length).toBeGreaterThan(2);
        expect(pLoc.description.length).toBeGreaterThan(5);
      }

      expect(localizeGameStatus(status, locale).length).toBeGreaterThan(3);
      expect(localizeClassification('blunder', locale).length).toBeGreaterThan(2);
    }

    // Spot-check authentic toki pona labels
    expect(localizeBot(BOT_ROSTER[0], 'tok').name).toBe('pipi lili');
    expect(localizeBot(BOT_ROSTER[1], 'tok').name).toBe('akesi laso');
    expect(localizeClassification('blunder', 'tok')).toBe('pakala suli');
  });

  it('localizes Game Review coach explanations in all 4 languages', () => {
    const chess = new Chess(DEFAULT_POSITION);
    chess.move('e4');
    chess.move('e5');
    const afterBad = chess.move('f4'); // not blunder, just test record structure
    expect(afterBad).toBeTruthy();

    const record: MoveRecord = {
      ply: 3,
      san: 'Qh5',
      uci: 'd1h5',
      from: 'd1',
      to: 'h5',
      color: 'w',
      piece: 'q',
      fenAfter: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2',
    };

    for (const locale of ALL_LOCALES) {
      const text = explainReviewedMove({
        fenBefore: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
        fenAfter: record.fenAfter,
        playedMove: record,
        classification: 'blunder',
        evalBefore: { type: 'cp', value: 25 },
        evalAfter: { type: 'cp', value: -280 },
        bestMoveUci: 'g1f3',
        bestMoveSan: 'Nf3',
        refutationPv: ['g7g6', 'h5e5'],
        locale,
      });
      expect(text.length).toBeGreaterThan(15);
      expect(text).toContain('Nf3');
    }
  });
});
