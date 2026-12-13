import { Chess } from 'chess.js';
import { getBotSearchConfig, selectSuboptimalMove } from './eloConfig';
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

  public async computeBotMove(fen: string, elo: number): Promise<string | null> {
    if (this.terminated) return null;
    await this.init();
    if (this.terminated) return null;

    const chess = new Chess(fen);
    const legalMoves = chess.moves({ verbose: true });
    if (legalMoves.length === 0) return null;

    const legalUciMoves = legalMoves.map(
      (m) => `${m.from}${m.to}${m.promotion ?? ''}`
    );
    if (legalUciMoves.length === 1) {
      await delay(260);
      return legalUciMoves[0];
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
            MultiPV: 1,
          }
        : {
            UCI_LimitStrength: false,
            MultiPV: config.multipv,
          };

    const startedAt = performance.now();
    const result = await this.botClient.search({
      fen,
      depth: config.depth,
      movetime: config.movetime,
      options,
    });

    if (result.aborted || this.terminated) {
      return null;
    }

    const elapsed = performance.now() - startedAt;
    if (elapsed < config.minThinkMs) {
      await delay(config.minThinkMs - elapsed);
    }

    if (this.terminated) return null;

    if (config.mode === 'suboptimal-multipv') {
      return selectSuboptimalMove(result.candidates, legalUciMoves, config);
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
