import { describe, expect, it } from 'vitest';
import { countDefeatedBots, type BotProgressMap } from '../game/botProgress';
import {
  DEFAULT_POSITION,
  computeUndoTargetLength,
  parseImportedGame,
} from '../game/chessHelpers';
import { detectOpening, localizeOpeningName } from '../game/openings';
import { classifyMoveSound } from '../game/soundEffects';
import {
  DEFAULT_TIME_CONTROL,
  TIME_CONTROLS,
  formatClockMs,
  getTimeControl,
} from '../game/timeControl';
import type { GameStatusInfo, MoveRecord } from '../game/types';
import { localizeGameStatus } from '../i18n/translations';
import { LOCALES } from '../i18n/types';

function makeSans(sans: string[]): Pick<MoveRecord, 'san'>[] {
  return sans.map((san) => ({ san }));
}

describe('timeControl', () => {
  it('formats clock values cleanly above and below 10 seconds', () => {
    expect(formatClockMs(180_000)).toBe('3:00');
    expect(formatClockMs(65_000)).toBe('1:05');
    expect(formatClockMs(10_000)).toBe('0:10');
    expect(formatClockMs(9_540)).toBe('0:09.5');
    expect(formatClockMs(0)).toBe('0:00.0');
    expect(formatClockMs(-250)).toBe('0:00.0');
  });

  it('resolves presets and falls back to unlimited', () => {
    expect(TIME_CONTROLS.length).toBeGreaterThanOrEqual(5);
    expect(getTimeControl('3+2').incrementMs).toBe(2000);
    expect(getTimeControl('unknown').id).toBe(DEFAULT_TIME_CONTROL);
  });
});

describe('ECO opening detector', () => {
  it('detects deepest matching opening and localizes across all locales', () => {
    const italian = detectOpening(makeSans(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']));
    expect(italian?.eco).toBe('C50');
    expect(localizeOpeningName(italian!, 'ru')).toContain('Итальян');

    const najdorf = detectOpening(
      makeSans(['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Bg5'])
    );
    expect(najdorf?.eco).toBe('B90');
    expect(localizeOpeningName(najdorf!, 'en')).toContain('Najdorf');

    const qgd = detectOpening(makeSans(['d4', 'd5', 'c4', 'e6']));
    expect(qgd?.eco).toBe('D30');

    const london = detectOpening(makeSans(['d4', 'd5', 'Nf3', 'Nf6', 'Bf4']));
    expect(london?.eco).toBe('D02');
  });

  it('returns null on empty moves or custom starting FEN', () => {
    expect(detectOpening([])).toBeNull();
    expect(
      detectOpening(
        makeSans(['e4', 'e5']),
        '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'
      )
    ).toBeNull();
  });
});

describe('botProgress', () => {
  it('counts unique defeated bots in roster', () => {
    const progress: BotProgressMap = {
      ant: { wins: 2, draws: 1, losses: 0 },
      frog: { wins: 0, draws: 1, losses: 3 },
      tal: { wins: 1, draws: 0, losses: 4 },
      custom: { wins: 5, draws: 0, losses: 0 },
    };
    expect(countDefeatedBots(progress, ['ant', 'frog', 'tal', 'magnus'])).toBe(2);
  });
});

describe('parseImportedGame', () => {
  it('parses bare FEN strings and standard PGNs', () => {
    const fenInput = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
    const fenRes = parseImportedGame(fenInput);
    expect(fenRes.ok).toBe(true);
    if (fenRes.ok) {
      expect(fenRes.initialFen).toBe(fenInput);
      expect(fenRes.moves).toHaveLength(0);
    }

    const pgnRes = parseImportedGame('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1-0');
    expect(pgnRes.ok).toBe(true);
    if (pgnRes.ok) {
      expect(pgnRes.initialFen).toBe(DEFAULT_POSITION);
      expect(pgnRes.moves).toHaveLength(6);
      expect(pgnRes.moves[4].san).toBe('Bb5');
      expect(pgnRes.moves[5].uci).toBe('a7a6');
    }
  });

  it('parses PGN with custom [FEN] header and rejects invalid input', () => {
    const customFen = 'k7/4P3/4K3/8/8/8/8/8 w - - 0 1';
    const customPgn = `[SetUp "1"]\n[FEN "${customFen}"]\n\n1. e8=Q+`;
    const res = parseImportedGame(customPgn);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.initialFen).toBe(customFen);
      expect(res.moves).toHaveLength(1);
      expect(res.moves[0].promotion).toBe('q');
    }

    expect(parseImportedGame('   ')).toEqual({ ok: false, error: 'empty' });
    expect(parseImportedGame('not valid fen or pgn 12345')).toEqual({
      ok: false,
      error: 'invalid',
    });

    const withHeaders = parseImportedGame(
      `[White "Carlsen"]\n[Black "Nepo"]\n[WhiteElo "2855"]\n[BlackElo "?"]\n\n1. e4 e5`
    );
    expect(withHeaders.ok).toBe(true);
    if (withHeaders.ok) {
      expect(withHeaders.headers).toEqual({
        white: 'Carlsen',
        black: 'Nepo',
        whiteElo: 2855,
      });
    }
  });
});

describe('soundEffects & resigned/timeout localization', () => {
  it('classifies move sounds accurately', () => {
    expect(
      classifyMoveSound({ san: 'Qh5+', captured: undefined }, { inCheck: true })
    ).toBe('check');
    expect(
      classifyMoveSound({ san: 'e8=Q', promotion: 'q' }, { inCheck: false })
    ).toBe('promote');
    expect(
      classifyMoveSound({ san: 'O-O' }, { inCheck: false })
    ).toBe('castle');
    expect(
      classifyMoveSound({ san: 'Nxf3', captured: 'p' }, { inCheck: false })
    ).toBe('capture');
    expect(
      classifyMoveSound({ san: 'e4' }, { inCheck: false })
    ).toBe('move');
  });

  it('localizes resigned and timeout outcomes across all 4 locales', () => {
    const resigned: GameStatusInfo = {
      status: 'resigned',
      turn: 'w',
      inCheck: false,
      winner: 'b',
      kingSquareInCheck: null,
      label: 'Сдача — победа чёрных',
    };
    const timeout: GameStatusInfo = {
      status: 'timeout',
      turn: 'b',
      inCheck: false,
      winner: 'w',
      kingSquareInCheck: null,
      label: 'Время вышло — победа белых',
    };

    for (const loc of LOCALES.map((l) => l.code)) {
      expect(localizeGameStatus(resigned, loc).trim().length).toBeGreaterThan(3);
      expect(localizeGameStatus(timeout, loc).trim().length).toBeGreaterThan(3);
    }
  });
});

describe('computeUndoTargetLength', () => {
  it('allows undoing after game over in offline bot and local-2p modes until finalized', () => {
    const botMoves: Array<{ color: 'w' | 'b' }> = [
      { color: 'w' },
      { color: 'b' },
      { color: 'w' },
      { color: 'b' },
    ];
    // Bot checkmated White player on ply 4 -> removes 2 plies back to ply 2 (White's turn)
    expect(
      computeUndoTargetLength({
        gameMode: 'bot',
        moves: botMoves,
        playerColor: 'w',
        matchFinalized: false,
        hasForcedOutcome: false,
        baseTurn: 'w',
      })
    ).toEqual({ allowed: true, nextLength: 2 });

    // White player checkmated bot on ply 3 -> removes 1 ply back to ply 2 (White's turn)
    expect(
      computeUndoTargetLength({
        gameMode: 'bot',
        moves: botMoves.slice(0, 3),
        playerColor: 'w',
        matchFinalized: false,
        hasForcedOutcome: false,
        baseTurn: 'b',
      })
    ).toEqual({ allowed: true, nextLength: 2 });

    // Player as Black resigned after bot's move 1 -> clears resignation without dropping move 1
    expect(
      computeUndoTargetLength({
        gameMode: 'bot',
        moves: [{ color: 'w' }],
        playerColor: 'b',
        matchFinalized: false,
        hasForcedOutcome: true,
        baseTurn: 'b',
      })
    ).toEqual({ allowed: true, nextLength: 1 });

    // Player resigned on move 0 -> allowed, clears forced outcome
    expect(
      computeUndoTargetLength({
        gameMode: 'bot',
        moves: [],
        playerColor: 'w',
        matchFinalized: false,
        hasForcedOutcome: true,
        baseTurn: 'w',
      })
    ).toEqual({ allowed: true, nextLength: 0 });

    // Local 2P after checkmate -> removes 1 ply
    expect(
      computeUndoTargetLength({
        gameMode: 'local-2p',
        moves: botMoves,
        playerColor: 'w',
        matchFinalized: false,
        hasForcedOutcome: false,
        baseTurn: 'w',
      })
    ).toEqual({ allowed: true, nextLength: 3 });

    // Blocked after match is finalized, and in LAN / Bot vs Bot
    expect(
      computeUndoTargetLength({
        gameMode: 'bot',
        moves: botMoves,
        playerColor: 'w',
        matchFinalized: true,
        hasForcedOutcome: false,
        baseTurn: 'w',
      })
    ).toEqual({ allowed: false, nextLength: 4 });

    expect(
      computeUndoTargetLength({
        gameMode: 'lan',
        moves: botMoves,
        playerColor: 'w',
        matchFinalized: false,
        hasForcedOutcome: false,
        baseTurn: 'w',
      })
    ).toEqual({ allowed: false, nextLength: 4 });

    expect(
      computeUndoTargetLength({
        gameMode: 'bot-vs-bot',
        moves: botMoves,
        playerColor: 'w',
        matchFinalized: false,
        hasForcedOutcome: false,
        baseTurn: 'w',
      })
    ).toEqual({ allowed: false, nextLength: 4 });
  });
});
