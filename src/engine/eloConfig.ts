import type { EngineScore, ParsedInfoLine } from './uciParser';

export const MIN_ELO = 300;
export const MAX_ELO = 3000;
export const DEFAULT_ELO = 1200;

export interface EloPreset {
  elo: number;
  label: string;
}

export const ELO_PRESETS: EloPreset[] = [
  { elo: 400, label: 'Новичок' },
  { elo: 800, label: 'Любитель' },
  { elo: 1200, label: 'Клубный' },
  { elo: 1600, label: 'Разрядник' },
  { elo: 2000, label: 'КМС' },
  { elo: 2500, label: 'Мастер' },
  { elo: 3000, label: 'Гроссмейстер' },
];

export type BotStrengthMode = 'suboptimal-multipv' | 'uci-elo' | 'full-strength';

export interface BotSearchConfig {
  mode: BotStrengthMode;
  elo: number;
  depth: number;
  movetime: number;
  multipv: number;
  temperature: number;
  randomBlunderChance: number;
  uciElo?: number;
  minThinkMs: number;
}

export function clampElo(elo: number): number {
  if (!Number.isFinite(elo)) return DEFAULT_ELO;
  return Math.min(MAX_ELO, Math.max(MIN_ELO, Math.round(elo)));
}

export function getEloLabel(elo: number): string {
  const e = clampElo(elo);
  if (e < 600) return 'Новичок';
  if (e < 1000) return 'Любитель';
  if (e < 1400) return 'Клубный игрок';
  if (e < 1800) return 'Разрядник';
  if (e < 2200) return 'Кандидат в мастера';
  if (e < 2600) return 'Мастер ФИДЕ';
  if (e < 2900) return 'Международный мастер';
  return 'Гроссмейстер';
}

export function getEloDescription(elo: number): string {
  const e = clampElo(elo);
  if (e < 600) return 'Часто ошибается и зевает фигуры';
  if (e < 1000) return 'Играет просто, иногда упускает тактику';
  if (e < 1400) return 'Крепкая любительская и клубная игра';
  if (e < 1800) return 'Считает тактику и наказывает за зевки';
  if (e < 2200) return 'Сильная позиционная и тактическая игра';
  if (e < 2600) return 'Уровень мастера с глубоким расчётом';
  if (e < 2900) return 'Гроссмейстерская точность';
  return 'Максимальная сила Stockfish 19 Lite';
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.min(1, Math.max(0, t));
}

export function getBotSearchConfig(
  rawElo: number,
  engineMinElo = 1320,
  engineMaxElo = 3190
): BotSearchConfig {
  const elo = clampElo(rawElo);

  if (elo < engineMinElo) {
    // Smooth interpolation from 300 -> engineMinElo (~1320)
    const t = (elo - MIN_ELO) / Math.max(1, engineMinElo - MIN_ELO);
    const depth = Math.round(lerp(2, 7, t));
    const multipv = elo < 700 ? 8 : elo < 1050 ? 6 : 5;
    // Higher temperature => flatter probability across suboptimal moves
    const temperature = Math.round(lerp(360, 48, t));
    // Below 700 Elo, inject occasional completely human-like beginner blunders
    const randomBlunderChance =
      elo < 700 ? lerp(0.32, 0.03, (elo - MIN_ELO) / 400) : 0;

    return {
      mode: 'suboptimal-multipv',
      elo,
      depth,
      movetime: Math.round(lerp(180, 420, t)),
      multipv,
      temperature,
      randomBlunderChance,
      minThinkMs: 320,
    };
  }

  if (elo >= 2900) {
    return {
      mode: 'full-strength',
      elo,
      depth: 15,
      movetime: 1100,
      multipv: 1,
      temperature: 0,
      randomBlunderChance: 0,
      minThinkMs: 350,
    };
  }

  const t = (elo - engineMinElo) / Math.max(1, 2900 - engineMinElo);
  const clampedUciElo = Math.min(engineMaxElo, Math.max(engineMinElo, elo));
  return {
    mode: 'uci-elo',
    elo,
    depth: Math.round(lerp(8, 13, t)),
    movetime: Math.round(lerp(420, 900, t)),
    multipv: 1,
    temperature: 0,
    randomBlunderChance: 0,
    uciElo: clampedUciElo,
    minThinkMs: 340,
  };
}

export function scoreToComparableCp(score: EngineScore): number {
  if (score.type === 'cp') return score.value;
  // Map mate-in-N to large centipawn equivalents preserving preference for faster mates
  const sign = score.value >= 0 ? 1 : -1;
  return sign * (10000 - Math.min(99, Math.abs(score.value)) * 50);
}

/**
 * Selects a move from MultiPV candidates using Boltzmann/softmax temperature
 * and optional beginner blunder injection.
 */
export function selectSuboptimalMove(
  candidates: ParsedInfoLine[],
  legalUciMoves: string[],
  config: BotSearchConfig,
  rng: () => number = Math.random
): string {
  if (legalUciMoves.length === 0) {
    throw new Error('Cannot select bot move: no legal moves available');
  }

  if (
    config.randomBlunderChance > 0 &&
    legalUciMoves.length > 1 &&
    rng() < config.randomBlunderChance
  ) {
    const idx = Math.floor(rng() * legalUciMoves.length);
    return legalUciMoves[idx];
  }

  // Deduplicate by first move in PV, keeping highest depth entry per move
  const byMove = new Map<string, ParsedInfoLine>();
  for (const item of candidates) {
    const move = item.pv[0];
    if (!move || !legalUciMoves.includes(move)) continue;
    const prev = byMove.get(move);
    if (!prev || item.depth >= prev.depth) {
      byMove.set(move, item);
    }
  }

  const unique = Array.from(byMove.values());
  if (unique.length === 0) {
    return legalUciMoves[0];
  }
  if (unique.length === 1 || config.temperature <= 0) {
    unique.sort(
      (a, b) => scoreToComparableCp(b.score) - scoreToComparableCp(a.score)
    );
    return unique[0].pv[0];
  }

  const cps = unique.map((item) => scoreToComparableCp(item.score));
  const bestCp = Math.max(...cps);
  const weights = cps.map((cp) => {
    const delta = Math.max(-2500, cp - bestCp);
    return Math.exp(delta / Math.max(1, config.temperature));
  });

  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  if (!Number.isFinite(totalWeight) || totalWeight <= 0) {
    return unique[0].pv[0];
  }

  let threshold = rng() * totalWeight;
  for (let i = 0; i < unique.length; i++) {
    threshold -= weights[i];
    if (threshold <= 0) {
      return unique[i].pv[0];
    }
  }

  return unique[unique.length - 1].pv[0];
}
