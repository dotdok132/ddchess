import { Chess, DEFAULT_POSITION } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { BOT_ROSTER, CUSTOM_BOT_ID, resolveBotProfile } from '../engine/bots';
import {
  getBotPersonality,
  pickBotReaction,
  pickPersonalityOpeningMove,
  scoreMoveStyleBonus,
  selectStyledBotMove,
  type BotReactionEvent,
} from '../engine/botPersonality';
import { getBotSearchConfig } from '../engine/eloConfig';
import type { ParsedInfoLine } from '../engine/uciParser';
import { analyzePositionStatus, buildPgn } from '../game/chessHelpers';
import type { MoveRecord } from '../game/types';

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

describe('bot personalities & bot-vs-bot helpers', () => {
  it('provides complete style profiles and Russian reactions for all 12 bots', () => {
    const allIds = [...BOT_ROSTER.map((b) => b.id), CUSTOM_BOT_ID];
    expect(allIds.length).toBe(12);

    for (const id of allIds) {
      const p = getBotPersonality(id);
      expect(p.styleName.length).toBeGreaterThan(2);
      expect(p.traits.length).toBeGreaterThanOrEqual(2);
      expect(p.thinkPaceMs).toBeGreaterThan(100);
      for (const ev of REACTION_EVENTS) {
        expect(p.reactions[ev].length).toBeGreaterThanOrEqual(1);
        expect(p.reactions[ev][0].trim().length).toBeGreaterThan(3);
      }
    }
  });

  it('scores characteristic moves higher for matching bot personalities', () => {
    const ant = getBotPersonality('ant');
    const frog = getBotPersonality('frog');

    const antPawnScore = scoreMoveStyleBonus(DEFAULT_POSITION, 'a2a4', ant);
    const antKnightScore = scoreMoveStyleBonus(DEFAULT_POSITION, 'g1f3', ant);
    expect(antPawnScore).toBeGreaterThan(antKnightScore);

    const frogKnightScore = scoreMoveStyleBonus(DEFAULT_POSITION, 'g1f3', frog);
    const frogPawnScore = scoreMoveStyleBonus(DEFAULT_POSITION, 'e2e4', frog);
    expect(frogKnightScore).toBeGreaterThan(frogPawnScore);

    // Legal check + capture position: 1. e4 e5 2. Qh5 ... -> Qxe5+ (h5e5)
    const checkFen = 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq - 2 3';
    const tal = getBotPersonality('tal');
    const talCheckBonus = scoreMoveStyleBonus(checkFen, 'h5e5', tal);
    const talQuietBonus = scoreMoveStyleBonus(checkFen, 'a2a3', tal);
    expect(talCheckBonus).toBeGreaterThan(talQuietBonus);
  });

  it('picks legal signature opening moves matching bot identity', () => {
    const fischer = getBotPersonality('fischer');
    const fischerWhite = pickPersonalityOpeningMove(
      DEFAULT_POSITION,
      0,
      null,
      fischer,
      () => 0
    );
    expect(fischerWhite).toBe('e2e4');

    const chess = new Chess();
    chess.move('e4');
    const fischerBlack = pickPersonalityOpeningMove(
      chess.fen(),
      1,
      'e2e4',
      fischer,
      () => 0
    );
    expect(fischerBlack).toBe('c7c5');
  });

  it('respects maxStyleCpLoss budget in uci-elo mode and never picks blunders for Magnus', () => {
    const magnus = getBotPersonality('magnus');
    const config = getBotSearchConfig(2800);
    const candidates: ParsedInfoLine[] = [
      { depth: 12, multipv: 1, score: { type: 'cp', value: 40 }, pv: ['g1f3'] },
      { depth: 12, multipv: 2, score: { type: 'cp', value: -250 }, pv: ['a2a3'] },
    ];
    const picked = selectStyledBotMove(
      DEFAULT_POSITION,
      candidates,
      ['g1f3', 'a2a3', 'e2e4'],
      config,
      magnus,
      () => 0.1
    );
    expect(picked).toBe('g1f3');

    // Within 65 cp budget, Tal picks the aggressive check move over a slightly higher quiet line
    const tal = getBotPersonality('tal');
    const talCfg = getBotSearchConfig(1900);
    const checkFen = 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq - 2 3';
    const talCandidates: ParsedInfoLine[] = [
      { depth: 10, multipv: 1, score: { type: 'cp', value: 45 }, pv: ['d2d3'] },
      { depth: 10, multipv: 2, score: { type: 'cp', value: 25 }, pv: ['h5e5'] },
    ];
    const talPicked = selectStyledBotMove(
      checkFen,
      talCandidates,
      ['d2d3', 'h5e5'],
      talCfg,
      tal,
      () => 0
    );
    expect(talPicked).toBe('h5e5');
  });

  it('produces contextual Russian chatter reactions and custom bot-vs-bot PGN labels', () => {
    const talBot = resolveBotProfile('tal', 1900);
    const fischerBot = resolveBotProfile('fischer', 2300);

    const chess = new Chess('rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq - 2 3');
    const res = chess.move({ from: 'h5', to: 'e5' });
    expect(res).toBeTruthy();
    const record: MoveRecord = {
      ply: 3,
      san: res!.san,
      uci: 'h5e5',
      from: res!.from,
      to: res!.to,
      color: res!.color,
      piece: res!.piece,
      captured: res!.captured,
      fenAfter: chess.fen(),
    };
    const status = analyzePositionStatus(chess);
    const reaction = pickBotReaction(talBot, record, status, true, () => 0);
    expect(reaction).toBeTruthy();

    const pgn = buildPgn(
      [record],
      'w',
      0,
      status,
      talBot.name,
      `${talBot.name} (${talBot.elo})`,
      `${fischerBot.name} (${fischerBot.elo})`
    );
    expect(pgn).toContain('[White "Михаил Таль (1900)"]');
    expect(pgn).toContain('[Black "Бобби Фишер (2300)"]');
  });
});
