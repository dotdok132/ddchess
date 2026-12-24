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
  oversightChance: number;
  missTacticChance: number;
  cpScaleCap: number;
  mercyFactor: number;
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
    const depth = Math.max(1, Math.round(lerp(1, 5, t * t)));
    const multipv = elo < 600 ? 12 : elo < 950 ? 10 : elo < 1150 ? 8 : 6;
    // Higher temperature => flatter probability across suboptimal moves
    const temperature = Math.round(lerp(650, 110, t));
    // Below 1050 Elo, inject occasional human-like blunders (keeps 1200 at 0)
    const randomBlunderChance =
      elo < 1050 ? lerp(0.45, 0.04, (elo - MIN_ELO) / 750) : 0;
    const oversightChance = lerp(0.35, 0.08, t);
    const missTacticChance = lerp(0.62, 0.06, t);
    const cpScaleCap = Math.round(lerp(200, 620, t));
    const mercyFactor = lerp(0.85, 0.12, t);

    return {
      mode: 'suboptimal-multipv',
      elo,
      depth,
      movetime: Math.round(lerp(120, 360, t)),
      multipv,
      temperature,
      randomBlunderChance,
      oversightChance,
      missTacticChance,
      cpScaleCap,
      mercyFactor,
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
      oversightChance: 0,
      missTacticChance: 0,
      cpScaleCap: 2500,
      mercyFactor: 0,
      minThinkMs: 350,
    };
  }

  const t = (elo - engineMinElo) / Math.max(1, 2900 - engineMinElo);
  const clampedUciElo = Math.min(engineMaxElo, Math.max(engineMinElo, elo));
  return {
    mode: 'uci-elo',
    elo,
    depth: Math.round(lerp(6, 13, t)),
    movetime: Math.round(lerp(360, 900, t)),
    multipv: 1,
    temperature: 0,
    randomBlunderChance: 0,
    oversightChance: 0,
    missTacticChance: 0,
    cpScaleCap: 2500,
    mercyFactor: 0,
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

  unique.sort(
    (a, b) => scoreToComparableCp(b.score) - scoreToComparableCp(a.score)
  );

  const bestCp = scoreToComparableCp(unique[0].score);
  const advantageScale =
    bestCp > 150 ? Math.min(1, (bestCp - 150) / 550) : 0;
  const mercyBoost = config.mercyFactor * advantageScale;

  // Step A: careless blunder injection
  const effectiveBlunderChance = Math.min(
    0.65,
    config.randomBlunderChance + mercyBoost * 0.28
  );
  if (
    effectiveBlunderChance > 0 &&
    legalUciMoves.length > 1 &&
    rng() < effectiveBlunderChance
  ) {
    const nonBest = legalUciMoves.filter((m) => m !== unique[0].pv[0]);
    const pool = nonBest.length > 0 ? nonBest : legalUciMoves;
    const idx = Math.floor(rng() * pool.length);
    return pool[idx];
  }

  // Step B: human-like oversight (non-top sloppy move)
  const effectiveOversightChance = Math.min(
    0.55,
    config.oversightChance + mercyBoost * 0.3
  );
  if (
    effectiveOversightChance > 0 &&
    legalUciMoves.length > 1 &&
    rng() < effectiveOversightChance
  ) {
    const topExcludeCount = config.elo < 700 ? 3 : config.elo < 1050 ? 2 : 1;
    const topSet = new Set(
      unique.slice(0, topExcludeCount).map((item) => item.pv[0])
    );
    const outsideTop = legalUciMoves.filter((m) => !topSet.has(m));
    if (outsideTop.length > 0) {
      const idx = Math.floor(rng() * outsideTop.length);
      return outsideTop[idx];
    }
    if (unique.length > 1) {
      const weakerHalf = unique.slice(Math.max(1, Math.floor(unique.length / 2)));
      const idx = Math.floor(rng() * weakerHalf.length);
      return weakerHalf[idx].pv[0];
    }
  }

  // Step C: occasionally overlook sharp tactical spikes or forced mates
  let pool = unique;
  if (pool.length > 1) {
    const secondCp = scoreToComparableCp(pool[1].score);
    const isSharpTactic =
      (bestCp >= 5000 && secondCp < 5000) || bestCp - secondCp >= 160;
    const effectiveMissChance = Math.min(
      0.8,
      config.missTacticChance + mercyBoost * 0.2
    );
    if (isSharpTactic && effectiveMissChance > 0 && rng() < effectiveMissChance) {
      const nonTactic = pool.filter(
        (item) => bestCp - scoreToComparableCp(item.score) > 80
      );
      if (nonTactic.length > 0) {
        pool = nonTactic;
      }
    }
  }

  if (pool.length === 1 || config.temperature <= 0) {
    return pool[0].pv[0];
  }

  // Step D: softmax with cpScaleCap and mercy temperature scaling
  const effectiveTemp = config.temperature * (1 + mercyBoost * 0.9);
  const cps = pool.map((item) => scoreToComparableCp(item.score));
  const poolBestCp = Math.max(...cps);
  const weights = cps.map((cp) => {
    const delta = Math.max(-config.cpScaleCap, cp - poolBestCp);
    return Math.exp(delta / Math.max(1, effectiveTemp));
  });

  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  if (!Number.isFinite(totalWeight) || totalWeight <= 0) {
    return pool[0].pv[0];
  }

  let threshold = rng() * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    threshold -= weights[i];
    if (threshold <= 0) {
      return pool[i].pv[0];
    }
  }

  return pool[pool.length - 1].pv[0];
}
