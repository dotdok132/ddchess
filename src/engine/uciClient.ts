import {
  parseBestMove,
  parseInfoLine,
  parseUciOption,
  type ParsedBestMove,
  type ParsedInfoLine,
} from './uciParser';

export interface SearchRequest {
  fen: string;
  depth?: number;
  movetime?: number;
  options?: Record<string, string | number | boolean>;
  onInfo?: (info: ParsedInfoLine) => void;
}

export interface SearchResult {
  bestMove: string | null;
  ponder?: string;
  candidates: ParsedInfoLine[];
  aborted: boolean;
}

interface PendingSearch {
  request: SearchRequest;
  resolve: (result: SearchResult) => void;
  reject: (err: Error) => void;
  candidatesByMultipv: Map<number, ParsedInfoLine>;
  maxDepthSeen: number;
  aborted: boolean;
}

export class UciEngineClient {
  private readonly workerUrl: string;
  private worker: Worker | null = null;
  private ready = false;
  private terminated = false;
  private initPromise: Promise<void> | null = null;

  public uciEloMin = 1320;
  public uciEloMax = 3190;

  private activeSearch: PendingSearch | null = null;
  private queuedSearch: PendingSearch | null = null;
  private waiterResolvers: Array<{
    predicate: (line: string) => boolean;
    resolve: (line: string) => void;
    reject: (err: Error) => void;
  }> = [];
  private stopInFlight = false;
  private processingQueue = false;

  constructor(workerUrl: string) {
    this.workerUrl = workerUrl;
  }

  public init(): Promise<void> {
    if (this.terminated) {
      return Promise.reject(new Error('Engine client is terminated'));
    }
    if (this.ready) {
      return Promise.resolve();
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = new Promise<void>((resolve, reject) => {
      try {
        // Must use classic Worker (NOT { type: 'module' }) for Stockfish WASM
        const worker = new Worker(this.workerUrl);
        this.worker = worker;

        worker.onmessage = (event: MessageEvent<unknown>) => {
          const raw = typeof event.data === 'string' ? event.data : String(event.data ?? '');
          for (const line of raw.split(/\r?\n/)) {
            const trimmed = line.trim();
            if (trimmed) this.handleLine(trimmed);
          }
        };

        worker.onerror = (event: ErrorEvent) => {
          const err = new Error(event.message || 'Stockfish worker error');
          if (!this.ready) {
            reject(err);
          }
          this.failPending(err);
        };

        const boot = async () => {
          const uciOk = this.waitFor((line) => line === 'uciok', 15000);
          this.send('uci');
          await uciOk;

          this.send('setoption name Hash value 16');
          const readyOk = this.waitFor((line) => line === 'readyok', 10000);
          this.send('isready');
          await readyOk;

          this.ready = true;
          resolve();
        };

        boot().catch((err) => {
          this.initPromise = null;
          reject(err instanceof Error ? err : new Error(String(err)));
        });
      } catch (err) {
        this.initPromise = null;
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });

    return this.initPromise;
  }

  public async search(request: SearchRequest): Promise<SearchResult> {
    if (this.terminated) {
      return { bestMove: null, candidates: [], aborted: true };
    }
    await this.init();
    if (this.terminated) {
      return { bestMove: null, candidates: [], aborted: true };
    }

    return new Promise<SearchResult>((resolve, reject) => {
      const pending: PendingSearch = {
        request,
        resolve,
        reject,
        candidatesByMultipv: new Map<number, ParsedInfoLine>(),
        maxDepthSeen: 0,
        aborted: false,
      };

      // Coalesce queued searches (latest-wins) so rapid history scrubbing stays responsive
      if (this.queuedSearch) {
        this.queuedSearch.aborted = true;
        this.queuedSearch.resolve({
          bestMove: null,
          candidates: [],
          aborted: true,
        });
      }
      this.queuedSearch = pending;

      if (this.activeSearch && !this.stopInFlight) {
        this.activeSearch.aborted = true;
        this.stopInFlight = true;
        this.send('stop');
      }

      void this.pumpQueue();
    });
  }

  public stop(): void {
    if (this.queuedSearch) {
      this.queuedSearch.aborted = true;
      this.queuedSearch.resolve({
        bestMove: null,
        candidates: [],
        aborted: true,
      });
      this.queuedSearch = null;
    }

    if (this.activeSearch && !this.stopInFlight) {
      this.activeSearch.aborted = true;
      this.stopInFlight = true;
      this.send('stop');
    }
  }

  public terminate(): void {
    if (this.terminated) return;
    this.terminated = true;
    this.ready = false;

    const abortedResult: SearchResult = {
      bestMove: null,
      candidates: [],
      aborted: true,
    };

    if (this.queuedSearch) {
      this.queuedSearch.aborted = true;
      this.queuedSearch.resolve(abortedResult);
      this.queuedSearch = null;
    }
    if (this.activeSearch) {
      this.activeSearch.aborted = true;
      this.activeSearch.resolve(abortedResult);
      this.activeSearch = null;
    }
    for (const waiter of this.waiterResolvers) {
      waiter.reject(new Error('Engine terminated'));
    }
    this.waiterResolvers = [];

    if (this.worker) {
      try {
        this.worker.postMessage('quit');
      } catch {
        // Ignore postMessage failure on shutdown
      }
      this.worker.terminate();
      this.worker = null;
    }
  }

  private async pumpQueue(): Promise<void> {
    if (this.processingQueue) return;
    this.processingQueue = true;

    try {
      while (!this.terminated && this.queuedSearch && !this.activeSearch) {
        const next = this.queuedSearch;
        this.queuedSearch = null;
        this.activeSearch = next;
        this.stopInFlight = false;

        try {
          const readyOk = this.waitFor((line) => line === 'readyok', 5000);
          this.send('isready');
          await readyOk;
        } catch {
          if (this.activeSearch === next) {
            this.activeSearch = null;
          }
          next.resolve({ bestMove: null, candidates: [], aborted: true });
          continue;
        }

        // Check if it was cancelled while waiting for readyok
        if (this.terminated || next.aborted || this.queuedSearch) {
          if (this.activeSearch === next) {
            this.activeSearch = null;
          }
          next.resolve({ bestMove: null, candidates: [], aborted: true });
          continue;
        }

        if (next.request.options) {
          for (const [name, value] of Object.entries(next.request.options)) {
            this.send(`setoption name ${name} value ${value}`);
          }
        }

        this.send(`position fen ${next.request.fen}`);

        const goParts = ['go'];
        if (next.request.depth !== undefined) {
          goParts.push('depth', String(next.request.depth));
        }
        if (next.request.movetime !== undefined) {
          goParts.push('movetime', String(next.request.movetime));
        }
        if (goParts.length === 1) {
          goParts.push('depth', '12');
        }
        this.send(goParts.join(' '));

        // Wait until activeSearch completes via bestmove
        await new Promise<void>((done) => {
          const checkDone = setInterval(() => {
            if (this.activeSearch !== next || this.terminated) {
              clearInterval(checkDone);
              done();
            }
          }, 15);
        });
      }
    } finally {
      this.processingQueue = false;
    }
  }

  private handleLine(line: string): void {
    const opt = parseUciOption(line);
    if (opt && opt.name === 'UCI_Elo') {
      this.uciEloMin = opt.min;
      this.uciEloMax = opt.max;
    }

    // Resolve any explicit waiters (uciok, readyok)
    if (this.waiterResolvers.length > 0) {
      const remaining: typeof this.waiterResolvers = [];
      for (const waiter of this.waiterResolvers) {
        if (waiter.predicate(line)) {
          waiter.resolve(line);
        } else {
          remaining.push(waiter);
        }
      }
      this.waiterResolvers = remaining;
    }

    const active = this.activeSearch;
    if (!active) return;

    const info = parseInfoLine(line);
    if (info && !active.aborted) {
      if (info.depth > active.maxDepthSeen) {
        active.maxDepthSeen = info.depth;
      }
      const existing = active.candidatesByMultipv.get(info.multipv);
      if (!existing || info.depth >= existing.depth) {
        active.candidatesByMultipv.set(info.multipv, info);
      }
      active.request.onInfo?.(info);
      return;
    }

    const best: ParsedBestMove | null = parseBestMove(line);
    if (line.startsWith('bestmove ')) {
      this.activeSearch = null;
      this.stopInFlight = false;
      const candidates = Array.from(active.candidatesByMultipv.values()).sort(
        (a, b) => a.multipv - b.multipv
      );
      active.resolve({
        bestMove: active.aborted ? null : best?.bestMove ?? null,
        ponder: best?.ponder,
        candidates,
        aborted: active.aborted,
      });
    }
  }

  private waitFor(predicate: (line: string) => boolean, timeoutMs: number): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiterResolvers = this.waiterResolvers.filter((w) => w.resolve !== wrappedResolve);
        reject(new Error(`UCI timeout after ${timeoutMs}ms`));
      }, timeoutMs);

      const wrappedResolve = (line: string) => {
        clearTimeout(timer);
        resolve(line);
      };

      const wrappedReject = (err: Error) => {
        clearTimeout(timer);
        reject(err);
      };

      this.waiterResolvers.push({
        predicate,
        resolve: wrappedResolve,
        reject: wrappedReject,
      });
    });
  }

  private failPending(err: Error): void {
    for (const waiter of this.waiterResolvers) {
      waiter.reject(err);
    }
    this.waiterResolvers = [];

    if (this.activeSearch) {
      this.activeSearch.reject(err);
      this.activeSearch = null;
    }
    if (this.queuedSearch) {
      this.queuedSearch.reject(err);
      this.queuedSearch = null;
    }
  }

  private send(cmd: string): void {
    if (!this.worker || this.terminated) return;
    this.worker.postMessage(cmd);
  }
}
