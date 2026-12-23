import type { PlayerColor } from './types';

export type ChessComTimeClass = 'bullet' | 'blitz' | 'rapid' | 'daily' | 'other';

export type ChessComTermination =
  | 'checkmate'
  | 'resigned'
  | 'timeout'
  | 'abandoned'
  | 'draw'
  | 'other';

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

export interface ChessComPlayerProfile {
  username: string;
  name?: string;
  title?: string;
  avatar?: string;
  url?: string;
  ratings: {
    bullet?: number;
    blitz?: number;
    rapid?: number;
    daily?: number;
  };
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
  movesCount: number;
  termination: ChessComTermination;
  chessComAccuracy?: { white: number; black: number };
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
const RECENT_USERNAMES_KEY = 'ddchess_chesscom_recent_v1';
const MAX_RECENT_USERNAMES = 6;
const GAME_URL_RE =
  /(?:https?:\/\/)?(?:www\.)?chess\.com\/(?:analysis\/)?(?:game\/(?:live|daily)|live\/game)\/(\d+)/i;
const PROFILE_URL_RE =
  /(?:https?:\/\/)?(?:www\.)?chess\.com\/member\/([a-zA-Z0-9_-]+)/i;
const USERNAME_RE = /^[a-zA-Z0-9_-]{2,30}$/;
const ARCHIVE_URL_RE = /\/games\/(\d{4})\/(\d{2})$/;
const PGN_FIRST_MOVE_RE = /\b1\.\s*\S+/;
const PGN_MOVE_NUMBER_RE = /(?:^|\s)(\d+)\.(?!\.)/g;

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

export function countPgnFullMoves(pgn: string): number {
  if (!pgn) return 0;
  // Strip PGN header tags and brace comments before scanning move numbers
  const body = pgn
    .replace(/^\[[^\]]*\]\s*$/gm, '')
    .replace(/\{[^}]*\}/g, ' ');
  let maxMove = 0;
  PGN_MOVE_NUMBER_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = PGN_MOVE_NUMBER_RE.exec(body)) !== null) {
    const n = Number(match[1]);
    if (Number.isInteger(n) && n > maxMove) {
      maxMove = n;
    }
  }
  return maxMove;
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

const DRAW_RESULTS = new Set([
  'agreed',
  'repetition',
  'stalemate',
  'insufficient',
  '50move',
  'timevsinsufficient',
]);

export function classifyTermination(
  whiteResult: string,
  blackResult: string
): ChessComTermination {
  const w = whiteResult.toLowerCase();
  const b = blackResult.toLowerCase();

  if (DRAW_RESULTS.has(w) || DRAW_RESULTS.has(b)) {
    return 'draw';
  }

  const loser = w === 'win' ? b : b === 'win' ? w : '';
  if (loser === 'checkmated') return 'checkmate';
  if (loser === 'resigned') return 'resigned';
  if (loser === 'timeout') return 'timeout';
  if (loser === 'abandoned') return 'abandoned';
  if (!loser && w !== 'win' && b !== 'win') return 'draw';
  return 'other';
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

    let chessComAccuracy: ChessComGameItem['chessComAccuracy'];
    if (g.accuracies && typeof g.accuracies === 'object') {
      const acc = g.accuracies as Record<string, unknown>;
      if (
        typeof acc.white === 'number' &&
        Number.isFinite(acc.white) &&
        typeof acc.black === 'number' &&
        Number.isFinite(acc.black)
      ) {
        chessComAccuracy = {
          white: Math.round(acc.white * 10) / 10,
          black: Math.round(acc.black * 10) / 10,
        };
      }
    }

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
      movesCount: countPgnFullMoves(g.pgn),
      termination: classifyTermination(whiteResult, blackResult),
      ...(chessComAccuracy ? { chessComAccuracy } : {}),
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
): Promise<{
  archives: ChessComArchiveInfo[];
  loadedArchivesCount: number;
  games: ChessComGameItem[];
}> {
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

  let loadedArchivesCount = 1;
  addGames(await fetchChessComArchiveGames(archives[0].url, username, options));

  if (mergedMap.size < 15 && archives.length > 1) {
    loadedArchivesCount = 2;
    addGames(await fetchChessComArchiveGames(archives[1].url, username, options));
  }

  if (mergedMap.size === 0 && archives.length > 2) {
    loadedArchivesCount = 3;
    addGames(await fetchChessComArchiveGames(archives[2].url, username, options));
  }

  const games = Array.from(mergedMap.values()).sort((a, b) => b.endTime - a.endTime);
  if (games.length === 0) {
    throw new ChessComFetchError('no_games');
  }

  return { archives, loadedArchivesCount, games };
}

function readRating(statsObj: Record<string, unknown>, key: string): number | undefined {
  const section = statsObj[key];
  if (!section || typeof section !== 'object') return undefined;
  const last = (section as Record<string, unknown>).last;
  if (!last || typeof last !== 'object') return undefined;
  const rating = (last as Record<string, unknown>).rating;
  if (typeof rating === 'number' && Number.isFinite(rating) && rating > 0) {
    return Math.round(rating);
  }
  return undefined;
}

export async function fetchChessComPlayerProfile(
  username: string,
  options?: ChessComFetchOptions
): Promise<ChessComPlayerProfile | null> {
  const normalized = username.trim().toLowerCase();
  if (!normalized || !USERNAME_RE.test(normalized)) {
    return null;
  }

  const base = `https://api.chess.com/pub/player/${encodeURIComponent(normalized)}`;
  const [profileRes, statsRes] = await Promise.allSettled([
    fetchJson(base, options),
    fetchJson(`${base}/stats`, options),
  ]);

  if (profileRes.status === 'rejected' && statsRes.status === 'rejected') {
    return null;
  }

  const p =
    profileRes.status === 'fulfilled' && profileRes.value && typeof profileRes.value === 'object'
      ? (profileRes.value as Record<string, unknown>)
      : {};
  const s =
    statsRes.status === 'fulfilled' && statsRes.value && typeof statsRes.value === 'object'
      ? (statsRes.value as Record<string, unknown>)
      : {};

  return {
    username: typeof p.username === 'string' && p.username.trim() ? p.username.trim() : normalized,
    ...(typeof p.name === 'string' && p.name.trim() ? { name: p.name.trim() } : {}),
    ...(typeof p.title === 'string' && p.title.trim() ? { title: p.title.trim() } : {}),
    ...(typeof p.avatar === 'string' && p.avatar.trim() ? { avatar: p.avatar.trim() } : {}),
    ...(typeof p.url === 'string' && p.url.trim() ? { url: p.url.trim() } : {}),
    ratings: {
      ...(readRating(s, 'chess_bullet') !== undefined ? { bullet: readRating(s, 'chess_bullet') } : {}),
      ...(readRating(s, 'chess_blitz') !== undefined ? { blitz: readRating(s, 'chess_blitz') } : {}),
      ...(readRating(s, 'chess_rapid') !== undefined ? { rapid: readRating(s, 'chess_rapid') } : {}),
      ...(readRating(s, 'chess_daily') !== undefined ? { daily: readRating(s, 'chess_daily') } : {}),
    },
  };
}

export async function findChessComGameById(
  username: string,
  gameId: string,
  options?: ChessComFetchOptions & { maxArchives?: number }
): Promise<ChessComGameItem | null> {
  const maxArchives = options?.maxArchives ?? 4;
  const archives = await fetchChessComArchives(username, options);
  const slice = archives.slice(0, maxArchives);

  for (const arch of slice) {
    if (options?.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const games = await fetchChessComArchiveGames(arch.url, username, options);
    const match = games.find((g) => g.id === gameId);
    if (match) return match;
  }

  return null;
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

export function loadRecentChessComUsernames(): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_USERNAMES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim().toLowerCase());
        return Array.from(new Set(cleaned)).slice(0, MAX_RECENT_USERNAMES);
      }
    }
  } catch {
    // Fall through to legacy single username key
  }

  const last = loadLastChessComUsername().trim().toLowerCase();
  return last ? [last] : [];
}

export function saveRecentChessComUsername(username: string): string[] {
  const cleaned = username.trim().toLowerCase();
  if (!cleaned) return loadRecentChessComUsernames();

  saveLastChessComUsername(cleaned);
  const existing = loadRecentChessComUsernames().filter((u) => u !== cleaned);
  const next = [cleaned, ...existing].slice(0, MAX_RECENT_USERNAMES);

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(RECENT_USERNAMES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function removeRecentChessComUsername(username: string): string[] {
  const cleaned = username.trim().toLowerCase();
  const next = loadRecentChessComUsernames().filter((u) => u !== cleaned);

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(RECENT_USERNAMES_KEY, JSON.stringify(next));
      if (loadLastChessComUsername().trim().toLowerCase() === cleaned) {
        if (next.length > 0) {
          localStorage.setItem(LAST_USERNAME_KEY, next[0]);
        } else {
          localStorage.removeItem(LAST_USERNAME_KEY);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}
