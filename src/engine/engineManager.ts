import { Chess } from 'chess.js';
import type { BotProfile } from './bots';
import {
  getBotPersonality,
  pickPersonalityOpeningMove,
  selectStyledBotMove,
  type BotBattleSpeed,
} from './botPersonality';
import { getBotSearchConfig } from './eloConfig';
import { UciEngineClient } from './uciClient';
import { normalizeScoreToWhite, type EngineScore } from './uciParser';

export interface LiveEvalUpdate {
  score: EngineScore;
  depth: number;
  bestLine: string[];
}

export class ChessEngineManager {
  private readonly evalClient: UciEngineClient;
  private readonly botClient: UciEngineClient;
  private initPromise: Promise<void> | null = null;
  private terminated = false;

  constructor(workerUrl?: string) {
    const resolvedUrl =
      workerUrl ??
      new URL('engine/stockfish-19-lite-single.js', window.location.href).href;
    this.evalClient = new UciEngineClient(resolvedUrl);
    this.botClient = new UciEngineClient(resolvedUrl);
  }

  public init(): Promise<void> {
    if (this.terminated) {
      return Promise.reject(new Error('EngineManager is terminated'));
    }
    if (this.initPromise) return this.initPromise;

    this.initPromise = Promise.all([
      this.evalClient.init(),
      this.botClient.init(),
    ]).then(() => undefined);

    return this.initPromise;
  }

  public async analyzePosition(
    fen: string,
    onUpdate: (update: LiveEvalUpdate) => void
  ): Promise<void> {
    if (this.terminated) return;
    await this.init();
    if (this.terminated) return;

    const chess = new Chess(fen);
    const sideToMove = chess.turn();

    await this.evalClient.search({
      fen,
      depth: 14,
      movetime: 1200,
      options: {
        UCI_LimitStrength: false,
        MultiPV: 1,
      },
      onInfo: (info) => {
        if (info.multipv !== 1) return;
        onUpdate({
          score: normalizeScoreToWhite(info.score, sideToMove),
          depth: info.depth,
          bestLine: info.pv,
        });
      },
    });
  }

  public stopAnalysis(): void {
    this.evalClient.stop();
  }

  public async computeBotMove(
    fen: string,
    botOrElo: BotProfile | number,
    opts?: {
      ply?: number;
      lastMoveUci?: string | null;
      speed?: BotBattleSpeed;
    }
  ): Promise<string | null> {
    if (this.terminated) return null;
    await this.init();
    if (this.terminated) return null;

    const chess = new Chess(fen);
    const legalMoves = chess.moves({ verbose: true });
    if (legalMoves.length === 0) return null;

    const legalUciMoves = legalMoves.map(
      (m) => `${m.from}${m.to}${m.promotion ?? ''}`
    );

    const elo = typeof botOrElo === 'number' ? botOrElo : botOrElo.elo;
    const personality =
      typeof botOrElo === 'number'
        ? getBotPersonality('custom')
        : getBotPersonality(botOrElo.id);

    const speed = opts?.speed ?? 'normal';
    const speedMult = speed === 'slow' ? 1.7 : speed === 'fast' ? 0.35 : 1.0;

    if (legalUciMoves.length === 1) {
      await delay(Math.round(240 * speedMult));
      return legalUciMoves[0];
    }

    const openingMove = pickPersonalityOpeningMove(
      fen,
      opts?.ply ?? 99,
      opts?.lastMoveUci ?? null,
      personality
    );
    if (openingMove && legalUciMoves.includes(openingMove)) {
      await delay(Math.max(120, Math.round(personality.thinkPaceMs * speedMult)));
      if (this.terminated) return null;
      return openingMove;
    }

    const config = getBotSearchConfig(
      elo,
      this.botClient.uciEloMin,
      this.botClient.uciEloMax
    );

    const options: Record<string, string | number | boolean> =
      config.mode === 'uci-elo'
        ? {
            UCI_LimitStrength: true,
            UCI_Elo: config.uciElo ?? config.elo,
            MultiPV: personality.maxStyleCpLoss > 0 ? 4 : 1,
          }
        : config.mode === 'suboptimal-multipv'
          ? {
              UCI_LimitStrength: false,
              MultiPV: config.multipv,
            }
          : {
              UCI_LimitStrength: false,
              MultiPV: 1,
            };

    const effectiveMovetime =
      speed === 'fast'
        ? Math.max(140, Math.round(config.movetime * 0.45))
        : config.movetime;
    const minThinkMs = Math.max(
      90,
      Math.round(personality.thinkPaceMs * speedMult)
    );

    const startedAt = performance.now();
    const result = await this.botClient.search({
      fen,
      depth: config.depth,
      movetime: effectiveMovetime,
      options,
    });

    if (result.aborted || this.terminated) {
      return null;
    }

    const elapsed = performance.now() - startedAt;
    if (elapsed < minThinkMs) {
      await delay(minThinkMs - elapsed);
    }

    if (this.terminated) return null;

    if (result.candidates.length > 0) {
      return selectStyledBotMove(
        fen,
        result.candidates,
        legalUciMoves,
        config,
        personality,
        Math.random,
        result.bestMove
      );
    }

    if (result.bestMove && legalUciMoves.includes(result.bestMove)) {
      return result.bestMove;
    }

    return legalUciMoves[0];
  }

  public stopBot(): void {
    this.botClient.stop();
  }

  public terminate(): void {
    this.terminated = true;
    this.evalClient.terminate();
    this.botClient.terminate();
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
