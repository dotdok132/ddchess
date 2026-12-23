export interface BotRecord {
  wins: number;
  draws: number;
  losses: number;
}

export type BotProgressMap = Record<string, BotRecord>;

const STORAGE_KEY = 'ddchess_bot_progress_v1';

export function loadBotProgress(): BotProgressMap {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as BotProgressMap;
  } catch {
    return {};
  }
}

export function recordBotResult(
  botId: string,
  outcome: 'win' | 'draw' | 'loss'
): BotProgressMap {
  const current = loadBotProgress();
  const prev = current[botId] ?? { wins: 0, draws: 0, losses: 0 };
  const updatedRecord: BotRecord = {
    wins: prev.wins + (outcome === 'win' ? 1 : 0),
    draws: prev.draws + (outcome === 'draw' ? 1 : 0),
    losses: prev.losses + (outcome === 'loss' ? 1 : 0),
  };
  const next: BotProgressMap = {
    ...current,
    [botId]: updatedRecord,
  };

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }

  return next;
}

export function countDefeatedBots(
  progress: BotProgressMap,
  rosterIds: readonly string[]
): number {
  let count = 0;
  for (const id of rosterIds) {
    if ((progress[id]?.wins ?? 0) > 0) {
      count++;
    }
  }
  return count;
}
