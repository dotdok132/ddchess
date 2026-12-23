import type { PlayerColor } from './types';

export type ChessComTimeClass = 'bullet' | 'blitz' | 'rapid' | 'daily' | 'other';

export interface ChessComArchiveInfo {
  url: string;
  year: number;
  month: number;
  label: string;
}

export interface ChessComPlayerInfo {
  username: string;
  rating?: number;
  result: string;
}

export interface ChessComGameItem {
  id: string;
  url: string;
  pgn: string;
  endTime: number;
  timeClass: ChessComTimeClass;
  timeControl: string;
  rated: boolean;
  white: ChessComPlayerInfo;
  black: ChessComPlayerInfo;
  searchedPlayerColor: PlayerColor;
  playerOutcome: 'win' | 'loss' | 'draw';
  scoreLabel: '1-0' | '0-1' | '1/2-1/2';
  openingName: string | null;
}

export type ChessComFetchErrorCode =
  | 'empty_username'
  | 'invalid_username'
  | 'game_url_needs_username'
  | 'not_found'
  | 'no_games'
  | 'rate_limited'
  | 'network';

export class ChessComFetchError extends Error {
  readonly code: ChessComFetchErrorCode;

  constructor(code: ChessComFetchErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'ChessComFetchError';
    this.code = code;
  }
}

export type ParsedChessComInput =
  | { kind: 'empty' }
  | { kind: 'username'; username: string }
  | { kind: 'game_url'; gameId: string }
  | { kind: 'invalid' };

export interface ChessComFetchOptions {
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

const LAST_USERNAME_KEY = 'ddchess_chesscom_username_v1';
const GAME_URL_RE =
  /(?:https?:\/\/)?(?:www\.)?chess\.com\/(?:analysis\/)?(?:game\/(?:live|daily)|live\/game)\/(\d+)/i;
const PROFILE_URL_RE =
  /(?:https?:\/\/)?(?:www\.)?chess\.com\/member\/([a-zA-Z0-9_-]+)/i;
const USERNAME_RE = /^[a-zA-Z0-9_-]{2,30}$/;
const ARCHIVE_URL_RE = /\/games\/(\d{4})\/(\d{2})$/;
const PGN_FIRST_MOVE_RE = /\b1\.\s*\S+/;

export function extractChessComGameId(url: string): string | null {
  const match = url.match(GAME_URL_RE);
  return match ? match[1] : null;
}

export function parseChessComInput(raw: string): ParsedChessComInput {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { kind: 'empty' };
  }

  const gameId = extractChessComGameId(trimmed);
  if (gameId) {
    return { kind: 'game_url', gameId };
  }

  const profileMatch = trimmed.match(PROFILE_URL_RE);
  if (profileMatch) {
    return { kind: 'username', username: profileMatch[1].toLowerCase() };
  }

  const cleaned = trimmed.startsWith('@') ? trimmed.slice(1).trim() : trimmed;
  if (USERNAME_RE.test(cleaned)) {
    return { kind: 'username', username: cleaned.toLowerCase() };
  }

  return { kind: 'invalid' };
}

export function formatChessComTimeControl(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  if (trimmed.includes('/')) {
    const [, denomStr] = trimmed.split('/');
    const denom = Number(denomStr);
    if (Number.isFinite(denom) && denom > 0) {
      const days = Math.round(denom / 86400);
      if (days >= 1) return `${days}d`;
    }
    return trimmed;
  }

  const [baseStr, incStr] = trimmed.split('+');
  const baseSec = Number(baseStr);
  const incSec = incStr !== undefined ? Number(incStr) : 0;

  if (!Number.isFinite(baseSec) || baseSec <= 0 || !Number.isFinite(incSec) || incSec < 0) {
    return trimmed;
  }

  if (baseSec < 60) {
    return incSec > 0 ? `${baseSec}s+${incSec}` : `${baseSec}s`;
  }

  const mins = baseSec / 60;
  const formattedMins = Number.isInteger(mins) ? String(mins) : mins.toFixed(1).replace(/\.0$/, '');
  return `${formattedMins}+${incSec}`;
}

export function extractOpeningFromEcoUrl(ecoUrl?: string): string | null {
  if (!ecoUrl) return null;
  const prefixMatch = ecoUrl.match(/\/openings\/([^?#]+)/i);
  const slug = prefixMatch ? prefixMatch[1] : ecoUrl;
  const tokens = slug.split('-').filter(Boolean);
  const kept: string[] = [];

  for (const token of tokens) {
    if (/^\d+\./.test(token)) {
      break;
    }
    kept.push(token);
  }

  const name = kept.join(' ').trim();
  return name.length > 0 ? name : null;
}

export function classifyChessComResult(
  whiteResult: string,
  blackResult: string
): { scoreLabel: '1-0' | '0-1' | '1/2-1/2'; winner: PlayerColor | null } {
  const w = whiteResult.toLowerCase();
  const b = blackResult.toLowerCase();

  if (w === 'win') {
    return { scoreLabel: '1-0', winner: 'w' };
  }
  if (b === 'win') {
    return { scoreLabel: '0-1', winner: 'b' };
  }
  return { scoreLabel: '1/2-1/2', winner: null };
}

export function parseArchiveUrl(url: string): ChessComArchiveInfo | null {
  const match = url.match(ARCHIVE_URL_RE);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return null;
  }
  return {
    url,
    year,
    month,
    label: `${match[1]}-${match[2]}`,
  };
}

function normalizeTimeClass(raw: unknown): ChessComTimeClass {
  switch (raw) {
    case 'bullet':
    case 'blitz':
    case 'rapid':
    case 'daily':
      return raw;
    default:
      return 'other';
  }
}

export function normalizeChessComGames(
  rawGames: unknown[],
  searchedUsername: string
): ChessComGameItem[] {
  const needle = searchedUsername.trim().toLowerCase();
  const items: ChessComGameItem[] = [];

  for (const entry of rawGames) {
    if (!entry || typeof entry !== 'object') continue;
    const g = entry as Record<string, unknown>;

    if (g.rules !== 'chess') continue;
    if (typeof g.pgn !== 'string' || !PGN_FIRST_MOVE_RE.test(g.pgn)) continue;
    if (!g.white || typeof g.white !== 'object') continue;
    if (!g.black || typeof g.black !== 'object') continue;

    const wRaw = g.white as Record<string, unknown>;
    const bRaw = g.black as Record<string, unknown>;
    if (typeof wRaw.username !== 'string' || !wRaw.username.trim()) continue;
    if (typeof bRaw.username !== 'string' || !bRaw.username.trim()) continue;

    const whiteUsername = wRaw.username.trim();
    const blackUsername = bRaw.username.trim();
    const whiteResult = typeof wRaw.result === 'string' ? wRaw.result : '';
    const blackResult = typeof bRaw.result === 'string' ? bRaw.result : '';
    const whiteRating =
      typeof wRaw.rating === 'number' && Number.isFinite(wRaw.rating) && wRaw.rating > 0
        ? Math.round(wRaw.rating)
        : undefined;
    const blackRating =
      typeof bRaw.rating === 'number' && Number.isFinite(bRaw.rating) && bRaw.rating > 0
        ? Math.round(bRaw.rating)
        : undefined;

    const url = typeof g.url === 'string' ? g.url : '';
    const endTime = typeof g.end_time === 'number' && Number.isFinite(g.end_time) ? g.end_time : 0;
    const uuid = typeof g.uuid === 'string' ? g.uuid : '';
    const id = extractChessComGameId(url) ?? (uuid || `${whiteUsername}-${blackUsername}-${endTime}`);

    const { scoreLabel, winner } = classifyChessComResult(whiteResult, blackResult);
    const searchedPlayerColor: PlayerColor =
      blackUsername.toLowerCase() === needle && whiteUsername.toLowerCase() !== needle
        ? 'b'
        : 'w';

    const playerOutcome: 'win' | 'loss' | 'draw' =
      winner === null ? 'draw' : winner === searchedPlayerColor ? 'win' : 'loss';

    const ecoUrl = typeof g.eco === 'string' ? g.eco : undefined;

    items.push({
      id,
      url,
      pgn: g.pgn,
      endTime,
      timeClass: normalizeTimeClass(g.time_class),
      timeControl: formatChessComTimeControl(
        typeof g.time_control === 'string' ? g.time_control : undefined
      ),
      rated: Boolean(g.rated),
      white: { username: whiteUsername, rating: whiteRating, result: whiteResult },
      black: { username: blackUsername, rating: blackRating, result: blackResult },
      searchedPlayerColor,
      playerOutcome,
      scoreLabel,
      openingName: extractOpeningFromEcoUrl(ecoUrl),
    });
  }

  return items.sort((a, b) => b.endTime - a.endTime);
}

async function fetchJson(
  url: string,
  options?: ChessComFetchOptions
): Promise<unknown> {
  const fetchFn = options?.fetchImpl ?? fetch;
  let response: Response;

  try {
    response = await fetchFn(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: options?.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    if (err && typeof err === 'object' && (err as { name?: string }).name === 'AbortError') {
      throw err;
    }
    throw new ChessComFetchError('network', 'Failed to reach Chess.com API');
  }

  if (response.status === 404) {
    throw new ChessComFetchError('not_found', 'Chess.com player not found');
  }
  if (response.status === 429) {
    throw new ChessComFetchError('rate_limited', 'Chess.com API rate limit exceeded');
  }
  if (!response.ok) {
    throw new ChessComFetchError('network', `Chess.com API error: HTTP ${response.status}`);
  }

  try {
    return await response.json();
  } catch {
    throw new ChessComFetchError('network', 'Invalid JSON from Chess.com API');
  }
}

export async function fetchChessComArchives(
  username: string,
  options?: ChessComFetchOptions
): Promise<ChessComArchiveInfo[]> {
  const normalized = username.trim().toLowerCase();
  if (!normalized) {
    throw new ChessComFetchError('empty_username');
  }
  if (!USERNAME_RE.test(normalized)) {
    throw new ChessComFetchError('invalid_username');
  }

  const data = await fetchJson(
    `https://api.chess.com/pub/player/${encodeURIComponent(normalized)}/games/archives`,
    options
  );

  const rawArchives =
    data && typeof data === 'object' && Array.isArray((data as { archives?: unknown }).archives)
      ? (data as { archives: unknown[] }).archives
      : [];

  const parsed: ChessComArchiveInfo[] = [];
  for (const item of rawArchives) {
    if (typeof item !== 'string') continue;
    const info = parseArchiveUrl(item);
    if (info) parsed.push(info);
  }

  return parsed.sort((a, b) => b.year - a.year || b.month - a.month);
}

export async function fetchChessComArchiveGames(
  archiveUrl: string,
  searchedUsername: string,
  options?: ChessComFetchOptions
): Promise<ChessComGameItem[]> {
  const data = await fetchJson(archiveUrl, options);
  const rawGames =
    data && typeof data === 'object' && Array.isArray((data as { games?: unknown }).games)
      ? (data as { games: unknown[] }).games
      : [];

  return normalizeChessComGames(rawGames, searchedUsername);
}

export async function fetchRecentChessComGames(
  username: string,
  options?: ChessComFetchOptions
): Promise<{ archives: ChessComArchiveInfo[]; games: ChessComGameItem[] }> {
  const archives = await fetchChessComArchives(username, options);
  if (archives.length === 0) {
    throw new ChessComFetchError('no_games');
  }

  const mergedMap = new Map<string, ChessComGameItem>();
  const addGames = (list: ChessComGameItem[]) => {
    for (const item of list) {
      if (!mergedMap.has(item.id)) {
        mergedMap.set(item.id, item);
      }
    }
  };

  addGames(await fetchChessComArchiveGames(archives[0].url, username, options));

  if (mergedMap.size < 15 && archives.length > 1) {
    addGames(await fetchChessComArchiveGames(archives[1].url, username, options));
  }

  if (mergedMap.size === 0 && archives.length > 2) {
    addGames(await fetchChessComArchiveGames(archives[2].url, username, options));
  }

  const games = Array.from(mergedMap.values()).sort((a, b) => b.endTime - a.endTime);
  if (games.length === 0) {
    throw new ChessComFetchError('no_games');
  }

  return { archives, games };
}

export function loadLastChessComUsername(): string {
  if (typeof localStorage === 'undefined') return '';
  try {
    return localStorage.getItem(LAST_USERNAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveLastChessComUsername(username: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const cleaned = username.trim().toLowerCase();
    if (cleaned) {
      localStorage.setItem(LAST_USERNAME_KEY, cleaned);
    }
  } catch {
    // Ignore storage errors
  }
}
