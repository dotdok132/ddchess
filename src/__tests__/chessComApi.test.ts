import { describe, expect, it, vi } from 'vitest';
import {
  ChessComFetchError,
  classifyChessComResult,
  classifyTermination,
  countPgnFullMoves,
  extractOpeningFromEcoUrl,
  fetchChessComArchives,
  fetchChessComPlayerProfile,
  fetchRecentChessComGames,
  findChessComGameById,
  formatChessComTimeControl,
  normalizeChessComGames,
  parseArchiveUrl,
  parseChessComInput,
} from '../game/chessComApi';
import { parseImportedGame } from '../game/chessHelpers';

const SAMPLE_CHESSCOM_PGN = `[Event "Live Chess"]
[Site "Chess.com"]
[Date "2026.12.22"]
[Round "-"]
[White "Hikaru"]
[Black "Challenger"]
[Result "1-0"]
[ECO "C50"]
[WhiteElo "3409"]
[BlackElo "2950"]
[TimeControl "180+2"]
[Termination "Hikaru won by resignation"]

1. e4 {[%clk 0:02:59.9]} 1... e5 {[%clk 0:02:59.5]} 2. Nf3 {[%clk 0:02:58.8]} 2... Nc6 {[%clk 0:02:58.1]} 3. Bc4 {[%clk 0:02:57.5]} 1-0`;

function makeRawGame(overrides: Record<string, unknown> = {}) {
  return {
    url: 'https://www.chess.com/game/live/190482488512',
    pgn: SAMPLE_CHESSCOM_PGN,
    time_control: '180+2',
    end_time: 1797969493,
    rated: true,
    rules: 'chess',
    time_class: 'blitz',
    eco: 'https://www.chess.com/openings/Italian-Game-Giuoco-Piano-3.Bc4-Bc5',
    white: { username: 'Hikaru', rating: 3409, result: 'win' },
    black: { username: 'Challenger', rating: 2950, result: 'resigned' },
    ...overrides,
  };
}

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('chessComApi', () => {
  describe('parseChessComInput', () => {
    it('parses usernames, @mentions, profile URLs, game URLs, empty, and invalid inputs', () => {
      expect(parseChessComInput('Hikaru')).toEqual({
        kind: 'username',
        username: 'hikaru',
      });
      expect(parseChessComInput('  @MagnusCarlsen  ')).toEqual({
        kind: 'username',
        username: 'magnuscarlsen',
      });
      expect(
        parseChessComInput('https://www.chess.com/member/DanielNaroditsky')
      ).toEqual({
        kind: 'username',
        username: 'danielnaroditsky',
      });
      expect(
        parseChessComInput('https://www.chess.com/game/live/190482488512')
      ).toEqual({
        kind: 'game_url',
        gameId: '190482488512',
      });
      expect(
        parseChessComInput('https://www.chess.com/analysis/game/daily/776655')
      ).toEqual({
        kind: 'game_url',
        gameId: '776655',
      });
      expect(parseChessComInput('   ')).toEqual({ kind: 'empty' });
      expect(parseChessComInput('a')).toEqual({ kind: 'invalid' });
      expect(parseChessComInput('bad user name!')).toEqual({ kind: 'invalid' });
    });
  });

  describe('formatChessComTimeControl', () => {
    it('formats standard, increment, bullet, and daily controls', () => {
      expect(formatChessComTimeControl('180')).toBe('3+0');
      expect(formatChessComTimeControl('180+2')).toBe('3+2');
      expect(formatChessComTimeControl('600')).toBe('10+0');
      expect(formatChessComTimeControl('30')).toBe('30s');
      expect(formatChessComTimeControl('30+1')).toBe('30s+1');
      expect(formatChessComTimeControl('1/86400')).toBe('1d');
      expect(formatChessComTimeControl('1/259200')).toBe('3d');
      expect(formatChessComTimeControl('')).toBe('');
    });
  });

  describe('extractOpeningFromEcoUrl', () => {
    it('extracts human-readable opening name without move notation', () => {
      expect(
        extractOpeningFromEcoUrl(
          'https://www.chess.com/openings/Italian-Game-Giuoco-Piano-3.Bc4-Bc5'
        )
      ).toBe('Italian Game Giuoco Piano');
      expect(
        extractOpeningFromEcoUrl(
          'https://www.chess.com/openings/Indian-Game-2.Bf4-e6-3.e3-d5-4.Bd3'
        )
      ).toBe('Indian Game');
      expect(extractOpeningFromEcoUrl(undefined)).toBeNull();
    });
  });

  describe('classifyChessComResult & normalizeChessComGames', () => {
    it('classifies game outcomes accurately', () => {
      expect(classifyChessComResult('win', 'resigned')).toEqual({
        scoreLabel: '1-0',
        winner: 'w',
      });
      expect(classifyChessComResult('checkmated', 'win')).toEqual({
        scoreLabel: '0-1',
        winner: 'b',
      });
      expect(classifyChessComResult('agreed', 'agreed')).toEqual({
        scoreLabel: '1/2-1/2',
        winner: null,
      });
    });

    it('filters out non-chess rules and empty PGNs, sorts newest first, and computes perspective', () => {
      const olderWin = makeRawGame({
        url: 'https://www.chess.com/game/live/100',
        end_time: 1000,
      });
      const newerLossAsBlack = makeRawGame({
        url: 'https://www.chess.com/game/live/200',
        end_time: 2000,
        white: { username: 'StrongGuy', rating: 3500, result: 'win' },
        black: { username: 'Hikaru', rating: 3400, result: 'timeout' },
      });
      const chess960 = makeRawGame({
        url: 'https://www.chess.com/game/live/300',
        end_time: 3000,
        rules: 'chess960',
      });
      const emptyPgn = makeRawGame({
        url: 'https://www.chess.com/game/live/400',
        end_time: 4000,
        pgn: '',
      });

      const items = normalizeChessComGames(
        [olderWin, chess960, newerLossAsBlack, emptyPgn],
        'hikaru'
      );

      expect(items).toHaveLength(2);
      expect(items[0].id).toBe('200');
      expect(items[0].searchedPlayerColor).toBe('b');
      expect(items[0].playerOutcome).toBe('loss');
      expect(items[0].scoreLabel).toBe('1-0');

      expect(items[1].id).toBe('100');
      expect(items[1].searchedPlayerColor).toBe('w');
      expect(items[1].playerOutcome).toBe('win');
      expect(items[1].openingName).toBe('Italian Game Giuoco Piano');
    });

    it('parses Chess.com archive URLs cleanly', () => {
      expect(
        parseArchiveUrl('https://api.chess.com/pub/player/hikaru/games/2026/12')
      ).toEqual({
        url: 'https://api.chess.com/pub/player/hikaru/games/2026/12',
        year: 2026,
        month: 12,
        label: '2026-12',
      });
      expect(parseArchiveUrl('https://api.chess.com/invalid')).toBeNull();
    });
  });

  describe('PubAPI fetchers', () => {
    it('merges previous month when the newest month has fewer than 15 games', async () => {
      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/archives')) {
          return mockJsonResponse({
            archives: [
              'https://api.chess.com/pub/player/hikaru/games/2026/11',
              'https://api.chess.com/pub/player/hikaru/games/2026/12',
            ],
          });
        }
        if (url.endsWith('/2026/12')) {
          return mockJsonResponse({
            games: [
              makeRawGame({
                url: 'https://www.chess.com/game/live/202',
                end_time: 2020,
              }),
            ],
          });
        }
        if (url.endsWith('/2026/11')) {
          return mockJsonResponse({
            games: [
              makeRawGame({
                url: 'https://www.chess.com/game/live/101',
                end_time: 1010,
              }),
            ],
          });
        }
        return mockJsonResponse({}, 404);
      });

      const result = await fetchRecentChessComGames('hikaru', {
        fetchImpl: fetchMock as typeof fetch,
      });

      expect(result.archives.map((a) => a.label)).toEqual(['2026-12', '2026-11']);
      expect(result.loadedArchivesCount).toBe(2);
      expect(result.games.map((g) => g.id)).toEqual(['202', '101']);
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it('counts PGN moves, classifies termination, and extracts accuracies', () => {
      expect(countPgnFullMoves(SAMPLE_CHESSCOM_PGN)).toBe(3);
      expect(classifyTermination('win', 'checkmated')).toBe('checkmate');
      expect(classifyTermination('timeout', 'win')).toBe('timeout');
      expect(classifyTermination('agreed', 'agreed')).toBe('draw');
      expect(classifyTermination('win', 'abandoned')).toBe('abandoned');

      const [game] = normalizeChessComGames(
        [makeRawGame({ accuracies: { white: 92.34, black: 74.88 } })],
        'hikaru'
      );
      expect(game.movesCount).toBe(3);
      expect(game.termination).toBe('resigned');
      expect(game.chessComAccuracy).toEqual({ white: 92.3, black: 74.9 });
    });

    it('fetches merged player profile and stats and falls back to null on failure', async () => {
      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/player/hikaru/stats')) {
          return mockJsonResponse({
            chess_blitz: { last: { rating: 3402 } },
            chess_bullet: { last: { rating: 3412 } },
            chess_rapid: { last: { rating: 2838 } },
          });
        }
        return mockJsonResponse({
          username: 'hikaru',
          name: 'Hikaru Nakamura',
          title: 'GM',
          avatar: 'https://images.chesscomfiles.com/avatar.png',
        });
      });

      const profile = await fetchChessComPlayerProfile('hikaru', {
        fetchImpl: fetchMock as typeof fetch,
      });
      expect(profile).toEqual({
        username: 'hikaru',
        name: 'Hikaru Nakamura',
        title: 'GM',
        avatar: 'https://images.chesscomfiles.com/avatar.png',
        ratings: { bullet: 3412, blitz: 3402, rapid: 2838 },
      });

      const failed = await fetchChessComPlayerProfile('nobody', {
        fetchImpl: vi.fn(async () => mockJsonResponse({}, 404)) as typeof fetch,
      });
      expect(failed).toBeNull();
    });

    it('finds a specific game across recent archives by numeric ID', async () => {
      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/archives')) {
          return mockJsonResponse({
            archives: [
              'https://api.chess.com/pub/player/hikaru/games/2026/11',
              'https://api.chess.com/pub/player/hikaru/games/2026/12',
            ],
          });
        }
        if (url.endsWith('/2026/12')) {
          return mockJsonResponse({
            games: [
              makeRawGame({
                url: 'https://www.chess.com/game/live/999',
              }),
            ],
          });
        }
        return mockJsonResponse({
          games: [
            makeRawGame({
              url: 'https://www.chess.com/game/live/123456',
            }),
          ],
        });
      });

      const found = await findChessComGameById('hikaru', '123456', {
        fetchImpl: fetchMock as typeof fetch,
      });
      expect(found?.id).toBe('123456');

      const missing = await findChessComGameById('hikaru', '777777', {
        fetchImpl: fetchMock as typeof fetch,
      });
      expect(missing).toBeNull();
    });

    it('maps 404, 429, empty archives, and network failures to typed error codes', async () => {
      await expect(
        fetchChessComArchives('missing', {
          fetchImpl: vi.fn(async () => mockJsonResponse({}, 404)) as typeof fetch,
        })
      ).rejects.toMatchObject({
        code: 'not_found',
      } satisfies Partial<ChessComFetchError>);

      await expect(
        fetchChessComArchives('busy', {
          fetchImpl: vi.fn(async () => mockJsonResponse({}, 429)) as typeof fetch,
        })
      ).rejects.toMatchObject({
        code: 'rate_limited',
      } satisfies Partial<ChessComFetchError>);

      await expect(
        fetchRecentChessComGames('emptyuser', {
          fetchImpl: vi.fn(async () =>
            mockJsonResponse({ archives: [] })
          ) as typeof fetch,
        })
      ).rejects.toMatchObject({
        code: 'no_games',
      } satisfies Partial<ChessComFetchError>);

      await expect(
        fetchChessComArchives('offline', {
          fetchImpl: vi.fn(async () => {
            throw new TypeError('Network error');
          }) as typeof fetch,
        })
      ).rejects.toMatchObject({
        code: 'network',
      } satisfies Partial<ChessComFetchError>);
    });

    it('parses a realistic Chess.com PGN with clk comments and headers', () => {
      const parsed = parseImportedGame(SAMPLE_CHESSCOM_PGN);
      expect(parsed.ok).toBe(true);
      if (parsed.ok) {
        expect(parsed.moves).toHaveLength(5);
        expect(parsed.headers).toEqual({
          white: 'Hikaru',
          black: 'Challenger',
          whiteElo: 3409,
          blackElo: 2950,
        });
      }
    });
  });
});
