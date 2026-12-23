import type { BotBattleSpeed } from '../engine/botPersonality';
import type { TimeControlId } from './timeControl';
import type { MoveRecord, PlayerColor } from './types';

export interface SavedGameRecord {
  id: string;
  dateIso: string;
  opponentName: string;
  opponentElo: number | null;
  playerColor: PlayerColor;
  mode: 'bot' | 'bot-vs-bot' | 'local-2p' | 'lan' | 'chesscom';
  result: '1-0' | '0-1' | '1/2-1/2';
  statusLabel: string;
  initialFen?: string;
  finalFen: string;
  moves: MoveRecord[];
  whiteName?: string;
  whiteElo?: number;
  blackName?: string;
  blackElo?: number;
  openingName?: string;
  sourceUrl?: string;
}

export interface ActiveGameSnapshot {
  gameId: string;
  gameMode: 'bot' | 'bot-vs-bot' | 'local-2p';
  initialFen: string;
  moves: MoveRecord[];
  playerColor: PlayerColor;
  orientation: PlayerColor;
  activeBotId: string;
  whiteBotId: string;
  blackBotId: string;
  customElo: number;
  botBattleSpeed: BotBattleSpeed;
  timeControlId: TimeControlId;
  clocksMs: { w: number; b: number };
  forcedOutcome: { status: 'resigned' | 'timeout'; winner: PlayerColor } | null;
  savedFinished: boolean;
}

const STORAGE_KEY = 'ddchess_games_v1';
const SESSION_KEY = 'ddchess_active_session_v1';
const MAX_SAVED_GAMES = 25;

export function loadSavedGames(): SavedGameRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as SavedGameRecord[];
  } catch {
    return [];
  }
}

export function saveGameRecord(record: SavedGameRecord): SavedGameRecord[] {
  const existing = loadSavedGames().filter((g) => g.id !== record.id);
  const next = [record, ...existing].slice(0, MAX_SAVED_GAMES);

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function deleteSavedGameRecord(id: string): SavedGameRecord[] {
  const next = loadSavedGames().filter((g) => g.id !== id);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function loadActiveGameSnapshot(): ActiveGameSnapshot | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveGameSnapshot>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.moves) ||
      (parsed.gameMode !== 'bot' &&
        parsed.gameMode !== 'bot-vs-bot' &&
        parsed.gameMode !== 'local-2p')
    ) {
      return null;
    }
    return parsed as ActiveGameSnapshot;
  } catch {
    return null;
  }
}

export function saveActiveGameSnapshot(snapshot: ActiveGameSnapshot): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearActiveGameSnapshot(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}
