import type { MoveRecord, PlayerColor } from './types';

export interface SavedGameRecord {
  id: string;
  dateIso: string;
  opponentName: string;
  opponentElo: number | null;
  playerColor: PlayerColor;
  mode: 'bot' | 'bot-vs-bot' | 'local-2p';
  result: '1-0' | '0-1' | '1/2-1/2';
  statusLabel: string;
  finalFen: string;
  moves: MoveRecord[];
}

const STORAGE_KEY = 'ddchess_games_v1';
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
