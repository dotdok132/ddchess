import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Square } from 'chess.js';
import { BoardOptionsSheet } from './components/BoardOptionsSheet';
import { BotAvatar } from './components/BotAvatar';
import { ChessBoard } from './components/ChessBoard';
import { EvalBar } from './components/EvalBar';
import { GameControls } from './components/GameControls';
import { GameOverDialog } from './components/GameOverDialog';
import { GameReviewPanel } from './components/GameReviewPanel';
import { HomeHub } from './components/HomeHub';
import { HorizontalMoveTicker } from './components/HorizontalMoveTicker';
import {
  ImportGameDialog,
  type ImportDialogTab,
  type ImportedChessComSelection,
} from './components/ImportGameDialog';
import { LanLobbyDialog } from './components/LanLobbyDialog';
import { MainMenu, type BotsArenaMode } from './components/MainMenu';
import { MoveHistory } from './components/MoveHistory';
import { NavSidebar, type AppTab } from './components/NavSidebar';
import { PlayerBanner } from './components/PlayerBanner';
import { PromotionDialog } from './components/PromotionDialog';
import { PuzzleTrainer } from './components/PuzzleTrainer';
import { ThemePickerDialog } from './components/ThemePickerDialog';
import { DEFAULT_POSITION, formatEvalText } from './game/chessHelpers';
import { localizeOpeningName } from './game/openings';
import {
  OFFLINE_PUZZLES,
  loadPuzzleProgress,
  type PuzzleProgress,
} from './game/puzzles';
import type { MoveRecord } from './game/types';
import { useChessGame } from './game/useChessGame';
import { useI18n } from './i18n/I18nContext';
import { useLanMultiplayer } from './lan/useLanMultiplayer';
import {
  localizeBot,
  localizeBotReaction,
  localizeClassification,
  localizeGameStatus,
} from './i18n/translations';
import {
  analyzeGameWithStockfish,
  type ReviewDepthMode,
} from './review/gameReviewRunner';
import {
  CLASSIFICATION_META,
  type GameReviewReport,
} from './review/reviewClassifier';

function getInitialTab(): AppTab {
  if (typeof window === 'undefined') return 'home';
  const param = new URLSearchParams(window.location.search).get('tab');
  if (
    param === 'home' ||
    param === 'bots' ||
    param === 'play' ||
    param === 'puzzles' ||
    param === 'analysis'
  ) {
    return param;
  }
  return 'home';
}

function getInitialJoinAddress(): string {
  if (typeof window === 'undefined') return '';
  return new URLSearchParams(window.location.search).get('join')?.trim() ?? '';
}

type BarIconName =
  | 'more'
  | 'undo'
  | 'back'
  | 'forward'
  | 'start'
  | 'end'
  | 'rematch'
  | 'review'
  | 'draw'
  | 'flag'
  | 'play'
  | 'pause';

function BarIcon({ name }: { name: BarIconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="board-bar-svg"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === 'more' && (
        <>
          <line x1="4" y1="7" x2="20" y2="7" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="17" x2="20" y2="17" />
        </>
      )}
      {name === 'undo' && (
        <>
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
        </>
      )}
      {name === 'back' && <polyline points="15 18 9 12 15 6" />}
      {name === 'forward' && <polyline points="9 18 15 12 9 6" />}
      {name === 'start' && (
        <>
          <line x1="6" y1="5" x2="6" y2="19" />
          <polyline points="17 18 11 12 17 6" />
        </>
      )}
      {name === 'end' && (
        <>
          <polyline points="7 18 13 12 7 6" />
          <line x1="18" y1="5" x2="18" y2="19" />
        </>
      )}
      {name === 'rematch' && (
        <>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </>
      )}
      {name === 'review' && (
        <>
          <circle cx="11" cy="11" r="6" />
          <path d="m20 20-4.2-4.2" />
        </>
      )}
      {name === 'draw' && (
        <>
          <path d="M5 12h14" />
          <path d="M8 7h8M8 17h8" />
        </>
      )}
      {name === 'flag' && (
        <>
          <path d="M5 21V4" />
          <path d="M5 4h11l-2 4 2 4H5" />
        </>
      )}
      {name === 'play' && <polygon points="7 4 19 12 7 20 7 4" />}
      {name === 'pause' && (
        <>
          <rect x="6" y="5" width="4" height="14" rx="1" />
          <rect x="14" y="5" width="4" height="14" rx="1" />
        </>
      )}
    </svg>
  );
}

const SHOW_EVAL_KEY = 'ddchess_show_eval_v1';

function loadShowEvalInGame(): boolean {
  if (typeof localStorage === 'undefined') return true;
  try {
    const raw = localStorage.getItem(SHOW_EVAL_KEY);
    return raw !== '0' && raw !== 'false';
  } catch {
    return true;
  }
}

export function App() {
  const { locale, t } = useI18n();
  const [activeTab, setActiveTab] = useState<AppTab>(() => getInitialTab());
  const [botsMenuMode, setBotsMenuMode] = useState<BotsArenaMode>('vs-bot');
  const [themeOpen, setThemeOpen] = useState<boolean>(false);
  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [importTab, setImportTab] = useState<ImportDialogTab>('chesscom');
  const [analysisPlayers, setAnalysisPlayers] = useState<{
    white: { name: string; rating?: number };
    black: { name: string; rating?: number };
  } | null>(null);
  const [analysisMeta, setAnalysisMeta] = useState<{
    openingName?: string | null;
    sourceUrl?: string | null;
  } | null>(null);
  const [reviewDepthMode, setReviewDepthMode] =
    useState<ReviewDepthMode>('balanced');
  const [autoPlaying, setAutoPlaying] = useState<boolean>(false);
  const [boardOptionsOpen, setBoardOptionsOpen] = useState<boolean>(false);
  const [gameOverOpen, setGameOverOpen] = useState<boolean>(false);
  const lastGameOverSigRef = useRef<string>('');
  const gameOverMountedRef = useRef<boolean>(false);
  const [initialJoinAddr] = useState<string>(() => getInitialJoinAddress());
  const [lanOpen, setLanOpen] = useState<boolean>(
    () => getInitialJoinAddress().length > 0
  );
  const [lanDialogTab, setLanDialogTab] = useState<'host' | 'join'>(() =>
    getInitialJoinAddress() ? 'join' : 'host'
  );
  const [showEvalInGame, setShowEvalInGame] = useState<boolean>(() =>
    loadShowEvalInGame()
  );
  const [analysisSideTab, setAnalysisSideTab] = useState<'review' | 'moves'>(
    'review'
  );
  const summaryDialogRef = useRef<HTMLDialogElement | null>(null);
  const [puzzleProgress, setPuzzleProgress] = useState<PuzzleProgress>(() =>
    loadPuzzleProgress()
  );

  // Game Review state
  const [reviewReport, setReviewReport] = useState<GameReviewReport | null>(
    null
  );
  const [reviewStatus, setReviewStatus] = useState<
    'idle' | 'running' | 'error'
  >('idle');
  const [reviewProgress, setReviewProgress] = useState<{
    done: number;
    total: number;
  }>({ done: 0, total: 0 });
  const [reviewError, setReviewError] = useState<string | null>(null);
  const reviewAbortRef = useRef<AbortController | null>(null);
  const reviewedMovesSigRef = useRef<string>('');

  const gameRef = useRef<ReturnType<typeof useChessGame> | null>(null);

  const lan = useLanMultiplayer({
    onGameStart: ({ playerColor, timeControlId, opponentName, initialFen }) => {
      gameRef.current?.startLanGame({
        playerColor,
        timeControlId,
        opponentName,
        initialFen,
      });
      setHasActiveGame(true);
      setActiveTab('play');
      setLanOpen(false);
    },
    onRemoteMove: (move) => {
      gameRef.current?.applyRemoteMove(move);
    },
    onStateSync: (sync) => {
      gameRef.current?.applyLanStateSync(sync);
      setHasActiveGame(true);
    },
    onRemoteOutcome: (outcome) => {
      gameRef.current?.applyRemoteOutcome(outcome);
    },
    getSyncSnapshot: () => {
      const g = gameRef.current;
      return {
        initialFen: g?.initialFen ?? DEFAULT_POSITION,
        movesUci: g?.moves.map((m) => m.uci) ?? [],
        clocksMs: g?.clocksMs ?? { w: 0, b: 0 },
        forcedOutcome:
          g && g.liveStatus.status !== 'playing' &&
          (g.liveStatus.status === 'resigned' ||
            g.liveStatus.status === 'timeout' ||
            g.liveStatus.status === 'draw_agreed')
            ? {
                status: g.liveStatus.status,
                winner: g.liveStatus.winner,
              }
            : null,
        playerColor: g?.playerColor ?? 'w',
        timeControlId: g?.activeTimeControl.id ?? 'unlimited',
      };
    },
  });

  const lanConnected = lan.status === 'connected' && !lan.peerDisconnected;

  const game = useChessGame({
    paused: activeTab !== 'play' && activeTab !== 'analysis',
    lanPeerConnected: lanConnected,
    onLanMoveCommitted: (record, clocksMs) => {
      lan.sendMove({
        from: record.from,
        to: record.to,
        promotion: record.promotion,
        ply: record.ply,
        clocksMs,
      });
    },
    onLanTimeout: (loser) => {
      lan.sendTimeout(loser);
    },
  });
  gameRef.current = game;

  const [hasActiveGame, setHasActiveGame] = useState<boolean>(
    () => game.hasRestoredGame
  );

  const toggleShowEvalInGame = useCallback(() => {
    setShowEvalInGame((prev) => {
      const next = !prev;
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(SHOW_EVAL_KEY, next ? '1' : '0');
        } catch {
          // Ignore storage errors
        }
      }
      return next;
    });
  }, []);

  const openImportDialog = useCallback((tab: ImportDialogTab) => {
    setImportTab(tab);
    setImportOpen(true);
  }, []);

  const currentMovesSig = useMemo(
    () => `${game.initialFen}|${game.moves.map((m) => m.uci).join(' ')}`,
    [game.initialFen, game.moves]
  );

  // Invalidate old review report if the moves list changes
  useEffect(() => {
    if (
      reviewedMovesSigRef.current &&
      reviewedMovesSigRef.current !== currentMovesSig
    ) {
      reviewAbortRef.current?.abort();
      setReviewReport(null);
      setReviewStatus('idle');
      setReviewError(null);
      reviewedMovesSigRef.current = '';
    }
  }, [currentMovesSig]);

  useEffect(() => {
    return () => {
      reviewAbortRef.current?.abort();
    };
  }, []);

  const cancelReview = useCallback(() => {
    reviewAbortRef.current?.abort();
    reviewAbortRef.current = null;
    setReviewStatus('idle');
  }, []);

  const startReviewForMoves = useCallback(
    async (
      targetMoves: MoveRecord[],
      startFen: string = DEFAULT_POSITION,
      depthOverride?: ReviewDepthMode
    ) => {
      if (targetMoves.length === 0) return;
      reviewAbortRef.current?.abort();
      const controller = new AbortController();
      reviewAbortRef.current = controller;

      const sig = `${startFen}|${targetMoves.map((m) => m.uci).join(' ')}`;
      reviewedMovesSigRef.current = sig;

      setReviewReport(null);
      setReviewStatus('running');
      setReviewError(null);
      setReviewProgress({ done: 0, total: targetMoves.length + 1 });

      try {
        const report = await analyzeGameWithStockfish(
          targetMoves,
          (done, total) => {
            if (!controller.signal.aborted) {
              setReviewProgress({ done, total });
            }
          },
          controller.signal,
          locale,
          startFen,
          depthOverride ?? reviewDepthMode
        );

        if (!controller.signal.aborted) {
          setReviewReport(report);
          setReviewStatus('idle');
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setReviewStatus('error');
        setReviewError(
          err instanceof Error ? err.message : t('review.errorFallback')
        );
      }
    },
    [locale, t, reviewDepthMode]
  );

  const handleChangeReviewDepth = useCallback(
    (nextMode: ReviewDepthMode) => {
      setReviewDepthMode(nextMode);
      if (
        activeTab === 'analysis' &&
        game.moves.length > 0 &&
        (reviewReport !== null || reviewStatus === 'running')
      ) {
        void startReviewForMoves(game.moves, game.initialFen, nextMode);
      }
    },
    [activeTab, game.moves, game.initialFen, reviewReport, reviewStatus, startReviewForMoves]
  );

  const dailyPuzzle = useMemo(() => {
    const nextUnsolved = OFFLINE_PUZZLES.find(
      (p) => !puzzleProgress.solvedIds.includes(p.id)
    );
    return nextUnsolved ?? OFFLINE_PUZZLES[0];
  }, [puzzleProgress.solvedIds]);

  const botColor = game.playerColor === 'w' ? 'b' : 'w';

  const getPlayerBannerProps = (color: 'w' | 'b') => {
    const capturedPieces =
      color === 'w'
        ? game.capturedSummary.capturedByWhite
        : game.capturedSummary.capturedByBlack;
    const rawDiff = game.capturedSummary.materialDiff;
    const materialAdvantage = color === 'w' ? rawDiff : -rawDiff;

    const hasClock =
      activeTab === 'play' && game.activeTimeControl.initialMs > 0;
    const clockMs = hasClock ? game.clocksMs[color] : null;
    const clockActive =
      hasClock &&
      game.moves.length > 0 &&
      game.liveStatus.status === 'playing' &&
      game.liveStatus.turn === color &&
      !(game.gameMode === 'bot-vs-bot' && game.botBattlePaused);

    if (game.gameMode === 'bot-vs-bot') {
      const slotBot = color === 'w' ? game.whiteBot : game.blackBot;
      return {
        name: localizeBot(slotBot, locale).name,
        color,
        isBot: true,
        avatar: slotBot.avatar,
        elo: slotBot.elo,
        isTurn:
          game.displayStatus.status === 'playing' &&
          game.displayStatus.turn === color,
        isThinking:
          game.botThinking &&
          !game.botBattlePaused &&
          !game.isViewingHistory &&
          game.liveStatus.turn === color,
        capturedPieces,
        materialAdvantage,
        clockMs,
        clockActive,
      };
    }

    if (game.gameMode === 'bot') {
      const isBot = color === botColor;
      return {
        name: isBot ? localizeBot(game.activeBot, locale).name : t('common.you'),
        color,
        isBot,
        avatar: isBot ? game.activeBot.avatar : undefined,
        elo: isBot ? game.activeBot.elo : undefined,
        isTurn:
          game.displayStatus.status === 'playing' &&
          game.displayStatus.turn === color,
        isThinking: isBot && game.botThinking && !game.isViewingHistory,
        capturedPieces,
        materialAdvantage,
        clockMs,
        clockActive,
      };
    }

    if (game.gameMode === 'lan') {
      const isLocal = color === game.playerColor;
      return {
        name: isLocal
          ? lan.playerName.trim() || t('common.you')
          : game.lanOpponentName,
        color,
        isBot: false,
        isTurn:
          game.displayStatus.status === 'playing' &&
          game.displayStatus.turn === color,
        isThinking: false,
        capturedPieces,
        materialAdvantage,
        clockMs,
        clockActive,
      };
    }

    if (game.gameMode === 'analysis' && analysisPlayers) {
      const player = color === 'w' ? analysisPlayers.white : analysisPlayers.black;
      return {
        name: player.name,
        color,
        isBot: false,
        elo: player.rating,
        isTurn:
          game.displayStatus.status === 'playing' &&
          game.displayStatus.turn === color,
        isThinking: false,
        capturedPieces,
        materialAdvantage,
        clockMs,
        clockActive,
      };
    }

    return {
      name: color === 'w' ? t('common.white') : t('common.black'),
      color,
      isBot: false,
      isTurn:
        game.displayStatus.status === 'playing' &&
        game.displayStatus.turn === color,
      isThinking: false,
      capturedPieces,
      materialAdvantage,
      clockMs,
      clockActive,
    };
  };

  const topColor = game.orientation === 'w' ? 'b' : 'w';
  const bottomColor = game.orientation;

  const isBoardView = activeTab === 'play' || activeTab === 'analysis';
  const controllableColor =
    game.gameMode === 'bot' || game.gameMode === 'lan'
      ? game.playerColor
      : 'both';

  // Review overlays (badges in scoresheet + badge & best-move arrow on board)
  const reviewMoveBadges = useMemo(() => {
    if (activeTab !== 'analysis' || !reviewReport) return undefined;
    const map = new Map<number, { symbol: string; color: string }>();
    for (const m of reviewReport.moves) {
      const meta = CLASSIFICATION_META[m.classification];
      map.set(m.ply, { symbol: meta.symbol, color: meta.color });
    }
    return map;
  }, [activeTab, reviewReport]);

  const activeReviewedMove = useMemo(() => {
    if (activeTab !== 'analysis' || !reviewReport || game.viewIndex === 0) {
      return null;
    }
    return reviewReport.moves[game.viewIndex - 1] ?? null;
  }, [activeTab, reviewReport, game.viewIndex]);

  const boardMoveBadge = useMemo(() => {
    if (!activeReviewedMove) return null;
    const meta = CLASSIFICATION_META[activeReviewedMove.classification];
    return {
      square: activeReviewedMove.to,
      symbol: meta.symbol,
      color: meta.color,
      title: localizeClassification(activeReviewedMove.classification, locale),
    };
  }, [activeReviewedMove, locale]);

  const bestMoveArrow = useMemo(() => {
    if (
      !activeReviewedMove ||
      !activeReviewedMove.isKeyMoment ||
      !activeReviewedMove.bestMoveUci ||
      activeReviewedMove.bestMoveUci.length < 4
    ) {
      return null;
    }
    return {
      from: activeReviewedMove.bestMoveUci.slice(0, 2) as Square,
      to: activeReviewedMove.bestMoveUci.slice(2, 4) as Square,
    };
  }, [activeReviewedMove]);

  const handleSelectTab = (tab: AppTab) => {
    setAutoPlaying(false);
    if (tab === 'analysis' && game.gameMode !== 'analysis') {
      setAnalysisPlayers(null);
      setAnalysisMeta(null);
      if (hasActiveGame && game.moves.length > 0) {
        game.openAnalysis(game.moves, game.orientation, game.initialFen);
      } else {
        game.openAnalysis([], 'w');
      }
    } else if (tab === 'play' && game.gameMode === 'analysis') {
      setAnalysisPlayers(null);
      setAnalysisMeta(null);
      game.startNewGame({
        bot: game.selectedBot,
        side: game.sideChoice,
      });
      setHasActiveGame(true);
    }
    setActiveTab(tab);
  };

  const handleOpenGameReview = () => {
    const movesCopy = [...game.moves];
    const orient = game.orientation;
    const startFen = game.initialFen;
    if (game.liveStatus.status !== 'playing' && !game.matchFinalized) {
      game.finalizeMatch();
    }
    setGameOverOpen(false);
    setAutoPlaying(false);
    setAnalysisPlayers(null);
    setAnalysisMeta(null);
    game.openAnalysis(movesCopy, orient, startFen);
    setActiveTab('analysis');
    void startReviewForMoves(movesCopy, startFen);
  };

  const handleRematch = useCallback(() => {
    if (game.liveStatus.status !== 'playing' && !game.matchFinalized) {
      game.finalizeMatch();
    }
    setGameOverOpen(false);
    if (game.gameMode === 'lan') {
      lan.offerRematch();
    } else if (game.gameMode === 'local-2p') {
      game.startLocalTwoPlayer();
    } else if (game.gameMode === 'bot-vs-bot') {
      game.startBotVsBot();
    } else if (game.gameMode === 'analysis') {
      setAnalysisPlayers(null);
      setAnalysisMeta(null);
      game.openAnalysis([], game.orientation);
    } else {
      game.startNewGame();
    }
  }, [game, lan]);

  const handleFinalizeMatch = useCallback(() => {
    game.finalizeMatch();
    setGameOverOpen(false);
  }, [game]);

  const handleUndoFromPopup = useCallback(() => {
    setGameOverOpen(false);
    game.undoMove();
  }, [game]);

  // Open the Game Over modal when a match reaches a terminal state during active play.
  // Skip auto-opening on initial page reload if the restored game was already finalized.
  useEffect(() => {
    const isInitialMount = !gameOverMountedRef.current;
    gameOverMountedRef.current = true;

    if (game.liveStatus.status === 'playing' || game.gameMode === 'analysis') {
      lastGameOverSigRef.current = '';
      setGameOverOpen(false);
      return;
    }

    const sig = `${game.gameId}:${game.moves.length}:${game.liveStatus.status}`;
    if (isInitialMount && game.matchFinalized) {
      lastGameOverSigRef.current = sig;
      return;
    }

    if (activeTab === 'play' && sig !== lastGameOverSigRef.current) {
      lastGameOverSigRef.current = sig;
      setGameOverOpen(true);
    }
  }, [
    activeTab,
    game.gameMode,
    game.gameId,
    game.moves.length,
    game.liveStatus.status,
    game.matchFinalized,
  ]);

  const handleImportChessComGame = useCallback(
    (selection: ImportedChessComSelection) => {
      const res = game.importPosition(selection.pgn, selection.orientation);
      if (res.ok) {
        setAutoPlaying(false);
        setAnalysisPlayers({
          white: selection.white,
          black: selection.black,
        });
        setAnalysisMeta({
          openingName: selection.openingName ?? null,
          sourceUrl: selection.url ?? null,
        });

        const finalFen =
          res.moves.length > 0
            ? res.moves[res.moves.length - 1].fenAfter
            : res.initialFen;
        const playerSide = selection.orientation === 'w' ? selection.white : selection.black;
        const oppSide = selection.orientation === 'w' ? selection.black : selection.white;
        game.saveExternalGameRecord({
          id: `chesscom-${selection.id ?? Date.now()}`,
          dateIso: selection.endTime
            ? new Date(selection.endTime * 1000).toISOString()
            : new Date().toISOString(),
          opponentName: `${selection.white.name} vs ${selection.black.name}`,
          opponentElo: oppSide.rating ?? playerSide.rating ?? null,
          playerColor: selection.orientation,
          mode: 'chesscom',
          result: selection.scoreLabel ?? '1/2-1/2',
          statusLabel: selection.terminationLabel || 'Chess.com',
          initialFen:
            res.initialFen !== DEFAULT_POSITION ? res.initialFen : undefined,
          finalFen,
          moves: res.moves,
          whiteName: selection.white.name,
          whiteElo: selection.white.rating,
          blackName: selection.black.name,
          blackElo: selection.black.rating,
          openingName: selection.openingName ?? undefined,
          sourceUrl: selection.url ?? undefined,
        });

        setActiveTab('analysis');
        setAnalysisSideTab('review');
        if (res.moves.length > 0) {
          void startReviewForMoves(res.moves, res.initialFen);
        }
      }
      return res;
    },
    [game, startReviewForMoves]
  );

  const handleImportPgn = useCallback(
    (input: string, autoReview: boolean) => {
      const res = game.importPosition(input);
      if (res.ok) {
        setAutoPlaying(false);
        setAnalysisMeta(null);
        const headers = res.headers;
        if (headers?.white || headers?.black) {
          setAnalysisPlayers({
            white: {
              name: headers.white ?? t('common.white'),
              rating: headers.whiteElo,
            },
            black: {
              name: headers.black ?? t('common.black'),
              rating: headers.blackElo,
            },
          });
        } else {
          setAnalysisPlayers(null);
        }
        setActiveTab('analysis');
        setAnalysisSideTab(res.moves.length > 0 ? 'review' : 'moves');
        if (autoReview && res.moves.length > 0) {
          void startReviewForMoves(res.moves, res.initialFen);
        }
      }
      return res;
    },
    [game, startReviewForMoves, t]
  );

  const openingLabel = game.opening
    ? `${game.opening.eco} · ${localizeOpeningName(game.opening, locale)}`
    : activeTab === 'analysis' && analysisMeta?.openingName
      ? analysisMeta.openingName
      : null;

  const isBoardViewActive = activeTab === 'play' || activeTab === 'analysis';

  // Auto-play replay timer in analysis mode
  useEffect(() => {
    if (!autoPlaying) return;
    if (activeTab !== 'analysis' || game.moves.length === 0) {
      setAutoPlaying(false);
      return;
    }
    if (game.viewIndex >= game.moves.length) {
      setAutoPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      game.stepForward();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [autoPlaying, activeTab, game.viewIndex, game.moves.length, game.stepForward]);

  const toggleAutoPlay = useCallback(() => {
    if (game.moves.length === 0) return;
    if (!autoPlaying && game.viewIndex >= game.moves.length) {
      game.goToStart();
      setAutoPlaying(true);
      return;
    }
    setAutoPlaying((prev) => !prev);
  }, [autoPlaying, game]);

  // Global keyboard shortcuts on board views (skip when typing in inputs or inside open dialog)
  useEffect(() => {
    if (!isBoardViewActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('dialog[open]')) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setAutoPlaying(false);
        game.stepBack();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setAutoPlaying(false);
        game.stepForward();
      } else if (e.key === 'Home') {
        e.preventDefault();
        setAutoPlaying(false);
        game.goToStart();
      } else if (e.key === 'End') {
        e.preventDefault();
        setAutoPlaying(false);
        game.goToEnd();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        game.flipBoard();
      } else if (e.key === ' ' && activeTab === 'analysis' && game.moves.length > 0) {
        e.preventDefault();
        toggleAutoPlay();
      } else if (
        (e.key === '[' || e.key === ']') &&
        activeTab === 'analysis' &&
        reviewReport
      ) {
        const keyMoments = reviewReport.moves.filter((m) => m.isKeyMoment);
        if (keyMoments.length === 0) return;
        e.preventDefault();
        setAutoPlaying(false);
        if (e.key === ']') {
          const next =
            keyMoments.find((m) => m.ply > game.viewIndex) ?? keyMoments[0];
          game.goToPly(next.ply);
        } else {
          let prev = keyMoments[keyMoments.length - 1];
          for (let i = keyMoments.length - 1; i >= 0; i--) {
            if (keyMoments[i].ply < game.viewIndex) {
              prev = keyMoments[i];
              break;
            }
          }
          game.goToPly(prev.ply);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isBoardViewActive, activeTab, game, reviewReport, toggleAutoPlay]);

  const handlePracticeFromPosition = useCallback(
    (fenBefore: string) => {
      if (game.playFromPosition(fenBefore)) {
        setAutoPlaying(false);
        setAnalysisPlayers(null);
        setAnalysisMeta(null);
        setHasActiveGame(true);
        setActiveTab('play');
      }
    },
    [game]
  );

  const isEvalVisible =
    activeTab === 'analysis' ||
    (showEvalInGame &&
      !(game.gameMode === 'lan' && game.liveStatus.status === 'playing'));

  const handleResign = useCallback(() => {
    game.resignGame();
    if (game.gameMode === 'lan') {
      lan.sendResign();
    }
  }, [game, lan]);

  const handleDisconnectLan = useCallback(async () => {
    await lan.disconnect();
    setLanDialogTab('host');
    setLanOpen(true);
  }, [lan]);

  return (
    <div className="app-frame">
      <NavSidebar
        activeTab={activeTab}
        hasActiveGame={hasActiveGame}
        engineReady={game.engineReady}
        engineError={game.engineError}
        soundEnabled={game.soundEnabled}
        showEvalInGame={showEvalInGame}
        onSelectTab={handleSelectTab}
        onOpenTheme={() => setThemeOpen(true)}
        onToggleSound={game.toggleSound}
        onToggleShowEval={toggleShowEvalInGame}
      />

      <div className={`app-main ${isBoardView ? 'is-board-view' : ''}`}>
        {activeTab === 'home' && (
          <HomeHub
            gameMode={game.gameMode}
            selectedBot={game.selectedBot}
            sideChoice={game.sideChoice}
            hasActiveGame={hasActiveGame}
            activeBot={game.activeBot}
            whiteBot={game.whiteBot}
            blackBot={game.blackBot}
            activeFen={game.displayFen}
            activeMovesCount={game.moves.length}
            activePlayerColor={game.playerColor}
            activeStatus={game.liveStatus}
            dailyPuzzle={dailyPuzzle}
            puzzleProgress={puzzleProgress}
            totalPuzzles={OFFLINE_PUZZLES.length}
            savedGames={game.savedGames}
            timeControlId={game.timeControlId}
            soundEnabled={game.soundEnabled}
            showEvalInGame={showEvalInGame}
            onChangeSideChoice={game.setSideChoice}
            onChangeTimeControl={game.setTimeControlId}
            onToggleSound={game.toggleSound}
            onToggleShowEval={toggleShowEvalInGame}
            onQuickPlayBot={(bot) => {
              setAnalysisPlayers(null);
              game.startNewGame({ bot, side: game.sideChoice });
              setHasActiveGame(true);
              setActiveTab('play');
            }}
            onResumeGame={() => {
              if (game.gameMode === 'analysis') {
                setAnalysisPlayers(null);
                game.startNewGame({
                  bot: game.selectedBot,
                  side: game.sideChoice,
                });
              }
              setActiveTab('play');
            }}
            onStartLocal2P={() => {
              setAnalysisPlayers(null);
              game.startLocalTwoPlayer();
              setHasActiveGame(true);
              setActiveTab('play');
            }}
            onOpenLan={() => {
              setLanDialogTab(lan.status === 'connected' ? 'host' : 'host');
              setLanOpen(true);
            }}
            lanConnected={lanConnected}
            onOpenBots={() => {
              setBotsMenuMode('vs-bot');
              setActiveTab('bots');
            }}
            onOpenBotArena={() => {
              setBotsMenuMode('bot-vs-bot');
              setActiveTab('bots');
            }}
            onOpenPuzzles={() => setActiveTab('puzzles')}
            onOpenChessComImport={() => openImportDialog('chesscom')}
            onOpenSavedGame={(record) => {
              setAutoPlaying(false);
              if (record.whiteName || record.blackName) {
                setAnalysisPlayers({
                  white: {
                    name: record.whiteName ?? t('common.white'),
                    rating: record.whiteElo,
                  },
                  black: {
                    name: record.blackName ?? t('common.black'),
                    rating: record.blackElo,
                  },
                });
              } else {
                setAnalysisPlayers(null);
              }
              setAnalysisMeta(
                record.openingName || record.sourceUrl
                  ? {
                      openingName: record.openingName ?? null,
                      sourceUrl: record.sourceUrl ?? null,
                    }
                  : null
              );
              game.openAnalysis(
                record.moves,
                record.playerColor,
                record.initialFen
              );
              setActiveTab('analysis');
              setAnalysisSideTab('review');
              if (record.moves.length > 0) {
                void startReviewForMoves(record.moves, record.initialFen);
              }
            }}
            onDeleteSavedGame={game.deleteSavedGame}
            onOpenAnalysis={(movesToLoad, orient, startFen) => {
              setAutoPlaying(false);
              setAnalysisPlayers(null);
              setAnalysisMeta(null);
              game.openAnalysis(movesToLoad, orient, startFen);
              setActiveTab('analysis');
              if (movesToLoad && movesToLoad.length > 0) {
                void startReviewForMoves(movesToLoad, startFen);
              }
            }}
            onOpenTheme={() => setThemeOpen(true)}
          />
        )}

        {activeTab === 'bots' && (
          <MainMenu
            arenaMode={botsMenuMode}
            onChangeArenaMode={setBotsMenuMode}
            selectedBotId={game.selectedBotId}
            whiteBotId={game.whiteBotId}
            blackBotId={game.blackBotId}
            customElo={game.customElo}
            selectedBot={game.selectedBot}
            selectedWhiteBot={game.selectedWhiteBot}
            selectedBlackBot={game.selectedBlackBot}
            sideChoice={game.sideChoice}
            timeControlId={game.timeControlId}
            battleSpeed={game.botBattleSpeed}
            botProgress={game.botProgress}
            engineReady={game.engineReady}
            engineError={game.engineError}
            canResume={hasActiveGame}
            previewFen={hasActiveGame ? game.displayFen : undefined}
            activeBot={game.activeBot}
            activeMovesCount={game.moves.length}
            activePlayerColor={game.playerColor}
            activeStatus={game.liveStatus}
            onSelectBotId={game.setSelectedBotId}
            onSelectWhiteBotId={game.setWhiteBotId}
            onSelectBlackBotId={game.setBlackBotId}
            onSwapBattleBots={game.swapBattleBots}
            onChangeCustomElo={game.setCustomElo}
            onChangeSideChoice={game.setSideChoice}
            onChangeTimeControl={game.setTimeControlId}
            onChangeBattleSpeed={game.setBotBattleSpeed}
            onStartGame={() => {
              game.startNewGame({
                bot: game.selectedBot,
                side: game.sideChoice,
              });
              setHasActiveGame(true);
              setActiveTab('play');
            }}
            onStartBotVsBot={() => {
              game.startBotVsBot({
                whiteBot: game.selectedWhiteBot,
                blackBot: game.selectedBlackBot,
                speed: game.botBattleSpeed,
              });
              setHasActiveGame(true);
              setActiveTab('play');
            }}
            onResumeGame={() => setActiveTab('play')}
            onOpenTheme={() => setThemeOpen(true)}
          />
        )}

        {activeTab === 'puzzles' && (
          <PuzzleTrainer
            progress={puzzleProgress}
            soundEnabled={game.soundEnabled}
            onProgressChange={setPuzzleProgress}
            onAnalyzePosition={(fen, orientation) => {
              setAutoPlaying(false);
              setAnalysisPlayers(null);
              setAnalysisMeta(null);
              game.openAnalysis([], orientation, fen);
              setActiveTab('analysis');
              setAnalysisSideTab('review');
            }}
          />
        )}

        {isBoardView && (() => {
          const keyMoments = reviewReport
            ? reviewReport.moves.filter((m) => m.isKeyMoment)
            : [];
          const handleNextKeyMoment = () => {
            if (keyMoments.length === 0) return;
            const next =
              keyMoments.find((m) => m.ply > game.viewIndex) ?? keyMoments[0];
            game.goToPly(next.ply);
          };
          const activeMeta = activeReviewedMove
            ? CLASSIFICATION_META[activeReviewedMove.classification]
            : null;
          const activeMoveNumber = activeReviewedMove
            ? Math.ceil(activeReviewedMove.ply / 2)
            : 0;
          const hasMobileCoachStrip = activeTab === 'analysis';

          return (
            <div className="play-workspace">
              <main className="workspace-grid">
                <div
                  className={`board-column ${
                    hasMobileCoachStrip ? 'has-coach-strip' : ''
                  }`}
                >
                  <HorizontalMoveTicker
                    moves={game.moves}
                    viewIndex={game.viewIndex}
                    moveBadges={reviewMoveBadges}
                    onSelectPly={game.goToPly}
                  />

                  {hasMobileCoachStrip && (
                    <div className="mobile-coach-strip">
                      {reviewStatus === 'running' && (
                        <div className="mobile-coach-running">
                          <div className="mobile-coach-top">
                            <span>
                              {t('play.reviewProgressShort', {
                                done: reviewProgress.done,
                                total: reviewProgress.total,
                              })}
                            </span>
                            <button
                              type="button"
                              className="btn btn-secondary btn-xs"
                              onClick={cancelReview}
                            >
                              {t('common.cancel')}
                            </button>
                          </div>
                          <div className="review-progress-track">
                            <div
                              className="review-progress-fill"
                              style={{
                                inlineSize: `${
                                  reviewProgress.total > 0
                                    ? Math.round(
                                        (reviewProgress.done /
                                          reviewProgress.total) *
                                          100
                                      )
                                    : 0
                                }%`,
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {reviewStatus !== 'running' &&
                        reviewReport &&
                        activeReviewedMove &&
                        activeMeta && (
                          <div className="mobile-coach-verdict">
                            <div className="mobile-coach-top">
                              <span
                                className="verdict-badge"
                                style={{ backgroundColor: activeMeta.color }}
                              >
                                {activeMeta.symbol}
                              </span>
                              <span className="mobile-coach-title">
                                {activeMoveNumber}
                                {activeReviewedMove.color === 'w'
                                  ? '. '
                                  : '... '}
                                {activeReviewedMove.san} ·{' '}
                                {localizeClassification(
                                  activeReviewedMove.classification,
                                  locale
                                )}
                              </span>
                              <span className="verdict-eval">
                                {formatEvalText(activeReviewedMove.evalBefore)}{' '}
                                →{' '}
                                {formatEvalText(activeReviewedMove.evalAfter)}
                              </span>
                              {keyMoments.length > 0 && (
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-xs"
                                  onClick={handleNextKeyMoment}
                                >
                                  {t('play.keyMomentShort')}
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-secondary btn-xs"
                                onClick={() =>
                                  summaryDialogRef.current?.showModal()
                                }
                              >
                                {t('play.summaryBtn')}
                              </button>
                            </div>
                            <p className="mobile-coach-text">
                              {activeReviewedMove.explanation}
                            </p>
                          </div>
                        )}

                      {reviewStatus !== 'running' &&
                        reviewReport &&
                        !activeReviewedMove && (
                          <div className="mobile-coach-top">
                            <span className="mobile-coach-title">
                              {t('play.whiteAcc', {
                                acc: reviewReport.white.accuracy.toFixed(0),
                              })}{' '}
                              ·{' '}
                              {t('play.blackAcc', {
                                acc: reviewReport.black.accuracy.toFixed(0),
                              })}
                            </span>
                            {keyMoments.length > 0 && (
                              <button
                                type="button"
                                className="btn btn-primary btn-xs"
                                onClick={handleNextKeyMoment}
                              >
                                {t('play.keyMomentsCount', {
                                  count: keyMoments.length,
                                })}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-secondary btn-xs"
                              onClick={() =>
                                summaryDialogRef.current?.showModal()
                              }
                            >
                              {t('play.summaryBtn')}
                            </button>
                          </div>
                        )}

                      {reviewStatus !== 'running' &&
                        !reviewReport &&
                        game.moves.length > 0 && (
                          <div className="mobile-coach-top">
                            <span className="mobile-coach-title">
                              {game.bestLine.length > 0
                                ? t('play.lineShort', {
                                    line: game.bestLine.slice(0, 4).join(' '),
                                  })
                                : t('play.readyToReview')}
                            </span>
                            <button
                              type="button"
                              className="btn btn-primary btn-xs"
                              onClick={() =>
                                startReviewForMoves(game.moves, game.initialFen)
                              }
                            >
                              {t('play.startReviewShort')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-xs"
                              onClick={() => {
                                setAnalysisPlayers(null);
                                game.openAnalysis([], game.orientation);
                              }}
                            >
                              {t('common.clearShort')}
                            </button>
                          </div>
                        )}

                      {reviewStatus !== 'running' &&
                        !reviewReport &&
                        game.moves.length === 0 && (
                          <div className="mobile-coach-top">
                            <span className="mobile-coach-title">
                              {t('play.analysisTitle')}
                            </span>
                            <button
                              type="button"
                              className="btn btn-primary btn-xs"
                              onClick={() => openImportDialog('chesscom')}
                            >
                              {t('play.chessComBtn')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-xs"
                              onClick={() => openImportDialog('pgn')}
                            >
                              {t('play.importBtn')}
                            </button>
                          </div>
                        )}
                    </div>
                  )}

                  {activeTab === 'play' &&
                    game.gameMode === 'lan' && (
                      <div className="lan-status-strip" aria-live="polite">
                        <div className="lan-status-strip-main">
                          <span
                            className={`lan-dot ${
                              lanConnected ? 'is-online' : 'is-offline'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="lan-strip-label">
                            {lanConnected
                              ? `${game.lanOpponentName}${
                                  lan.latencyMs !== null
                                    ? ` · ${t('lan.ping', { ms: lan.latencyMs })}`
                                    : ''
                                }`
                              : t('lan.statusDisconnected')}
                          </span>
                        </div>

                        {lan.incomingDrawOffer &&
                          game.liveStatus.status === 'playing' && (
                            <div className="lan-offer-actions">
                              <span className="lan-offer-text">
                                {t('lan.drawOfferedIncoming')}
                              </span>
                              <button
                                type="button"
                                className="btn btn-primary btn-xs"
                                onClick={() => lan.respondDraw(true)}
                              >
                                {t('common.accept')}
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-xs"
                                onClick={() => lan.respondDraw(false)}
                              >
                                {t('common.decline')}
                              </button>
                            </div>
                          )}

                        {!lan.incomingDrawOffer &&
                          lan.outgoingDrawOffer &&
                          game.liveStatus.status === 'playing' && (
                            <span className="lan-offer-text">
                              {t('lan.drawOfferedSent')}
                            </span>
                          )}

                        {lan.incomingRematchOffer && (
                          <div className="lan-offer-actions">
                            <span className="lan-offer-text">
                              {t('lan.rematchOfferedIncoming')}
                            </span>
                            <button
                              type="button"
                              className="btn btn-primary btn-xs"
                              onClick={() => lan.respondRematch(true)}
                            >
                              {t('common.accept')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-xs"
                              onClick={() => lan.respondRematch(false)}
                            >
                              {t('common.decline')}
                            </button>
                          </div>
                        )}

                        {!lan.incomingRematchOffer &&
                          lan.outgoingRematchOffer && (
                            <span className="lan-offer-text">
                              {t('lan.rematchOfferedSent')}
                            </span>
                          )}
                      </div>
                    )}

                  {activeTab === 'play' &&
                    (game.gameMode === 'bot' ||
                      game.gameMode === 'bot-vs-bot') &&
                    game.botChatter && (
                      <div className="bot-chatter-strip" aria-live="polite">
                        <BotAvatar
                          avatar={game.botChatter.bot.avatar}
                          className="bot-chatter-avatar"
                        />
                        <div className="bot-chatter-body">
                          <span className="bot-chatter-name">
                            {localizeBot(game.botChatter.bot, locale).name}:
                          </span>{' '}
                          <span className="bot-chatter-text">
                            {localizeBotReaction(
                              game.botChatter.bot.id,
                              game.botChatter.event,
                              locale,
                              game.botChatter.variant
                            )}
                          </span>
                        </div>
                      </div>
                    )}

                  <div className={`board-stage ${isEvalVisible ? '' : 'no-eval'}`}>
                    {isEvalVisible && (
                      <EvalBar
                        evalScore={game.evalScore}
                        orientation={game.orientation}
                      />
                    )}

                    <div className="board-stack">
                      <PlayerBanner {...getPlayerBannerProps(topColor)} />

                      <ChessBoard
                        fen={game.displayFen}
                        viewIndex={game.viewIndex}
                        orientation={game.orientation}
                        controllableColor={controllableColor}
                        canInteract={game.canHumanInteract}
                        isViewingHistory={game.isViewingHistory}
                        lastMove={game.lastDisplayedMove}
                        kingSquareInCheck={game.displayStatus.kingSquareInCheck}
                        moveBadge={boardMoveBadge}
                        bestMoveArrow={bestMoveArrow}
                        onMove={game.makeHumanMove}
                        onJumpToLive={game.goToEnd}
                      />

                      <PlayerBanner {...getPlayerBannerProps(bottomColor)} />
                    </div>
                  </div>

                  {activeTab === 'play' ? (
                    <div
                      className="unified-board-bar"
                      role="toolbar"
                      aria-label={t('play.boardNavAria')}
                    >
                      {game.gameMode === 'bot-vs-bot' ? (
                        <>
                          <button
                            type="button"
                            className="board-bar-btn"
                            onClick={() => setBoardOptionsOpen(true)}
                            aria-label={t('bar.more')}
                          >
                            <BarIcon name="more" />
                            <span className="board-bar-label">{t('bar.more')}</span>
                          </button>
                          <button
                            type="button"
                            className="board-bar-btn"
                            onClick={game.toggleBotBattlePause}
                            aria-label={
                              game.botBattlePaused
                                ? t('common.resume')
                                : t('common.pause')
                            }
                          >
                            <BarIcon
                              name={game.botBattlePaused ? 'play' : 'pause'}
                            />
                            <span className="board-bar-label">
                              {game.botBattlePaused
                                ? t('common.resume')
                                : t('common.pause')}
                            </span>
                          </button>
                          <button
                            type="button"
                            className="board-bar-btn"
                            onClick={game.cycleBotBattleSpeed}
                            aria-label={t('common.speed')}
                          >
                            <span className="board-bar-speed">
                              {game.botBattleSpeed === 'slow'
                                ? '0.5×'
                                : game.botBattleSpeed === 'fast'
                                  ? '2×'
                                  : '1×'}
                            </span>
                            <span className="board-bar-label">{t('common.speed')}</span>
                          </button>
                          <button
                            type="button"
                            className="board-bar-btn"
                            onClick={game.stepBack}
                            disabled={game.viewIndex === 0}
                            aria-label={t('history.stepBack')}
                            title={t('history.stepBackHint')}
                          >
                            <BarIcon name="back" />
                            <span className="board-bar-label">{t('bar.back')}</span>
                          </button>
                          <button
                            type="button"
                            className="board-bar-btn"
                            onClick={game.stepForward}
                            disabled={game.viewIndex === game.moves.length}
                            aria-label={t('history.stepForward')}
                            title={t('history.stepForwardHint')}
                          >
                            <BarIcon name="forward" />
                            <span className="board-bar-label">{t('bar.forward')}</span>
                          </button>
                        </>
                      ) : game.gameMode === 'lan' ? (
                        <>
                          <button
                            type="button"
                            className="board-bar-btn"
                            onClick={() => setBoardOptionsOpen(true)}
                            aria-label={t('bar.more')}
                          >
                            <BarIcon name="more" />
                            <span className="board-bar-label">{t('bar.more')}</span>
                          </button>
                          <button
                            type="button"
                            className="board-bar-btn"
                            onClick={lan.offerDraw}
                            disabled={
                              !lanConnected ||
                              game.liveStatus.status !== 'playing' ||
                              lan.outgoingDrawOffer
                            }
                            aria-label={t('common.drawOffer')}
                          >
                            <BarIcon name="draw" />
                            <span className="board-bar-label">
                              {lan.outgoingDrawOffer ? '…' : t('common.drawOffer')}
                            </span>
                          </button>
                          {game.liveStatus.status === 'playing' ? (
                            <button
                              type="button"
                              className="board-bar-btn is-danger"
                              onClick={handleResign}
                              aria-label={t('common.resign')}
                            >
                              <BarIcon name="flag" />
                              <span className="board-bar-label">
                                {t('common.resign')}
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="board-bar-btn is-accent"
                              disabled={!lanConnected || lan.outgoingRematchOffer}
                              onClick={lan.offerRematch}
                              aria-label={t('common.rematch')}
                            >
                              <BarIcon name="rematch" />
                              <span className="board-bar-label">
                                {lan.outgoingRematchOffer
                                  ? '…'
                                  : t('common.rematch')}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            className="board-bar-btn"
                            onClick={game.stepBack}
                            disabled={game.viewIndex === 0}
                            aria-label={t('history.stepBack')}
                            title={t('history.stepBackHint')}
                          >
                            <BarIcon name="back" />
                            <span className="board-bar-label">{t('bar.back')}</span>
                          </button>
                          <button
                            type="button"
                            className="board-bar-btn"
                            onClick={game.stepForward}
                            disabled={game.viewIndex === game.moves.length}
                            aria-label={t('history.stepForward')}
                            title={t('history.stepForwardHint')}
                          >
                            <BarIcon name="forward" />
                            <span className="board-bar-label">{t('bar.forward')}</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="board-bar-btn"
                            onClick={() => setBoardOptionsOpen(true)}
                            aria-label={t('bar.more')}
                          >
                            <BarIcon name="more" />
                            <span className="board-bar-label">{t('bar.more')}</span>
                          </button>
                          <button
                            type="button"
                            className="board-bar-btn"
                            onClick={game.undoMove}
                            disabled={!game.canUndo}
                            aria-label={t('common.undo')}
                            title={t('common.undo')}
                          >
                            <BarIcon name="undo" />
                            <span className="board-bar-label">{t('bar.undo')}</span>
                          </button>
                          <button
                            type="button"
                            className="board-bar-btn"
                            onClick={game.stepBack}
                            disabled={game.viewIndex === 0}
                            aria-label={t('history.stepBack')}
                            title={t('history.stepBackHint')}
                          >
                            <BarIcon name="back" />
                            <span className="board-bar-label">{t('bar.back')}</span>
                          </button>
                          <button
                            type="button"
                            className="board-bar-btn"
                            onClick={game.stepForward}
                            disabled={game.viewIndex === game.moves.length}
                            aria-label={t('history.stepForward')}
                            title={t('history.stepForwardHint')}
                          >
                            <BarIcon name="forward" />
                            <span className="board-bar-label">{t('bar.forward')}</span>
                          </button>
                          {game.liveStatus.status !== 'playing' &&
                          game.moves.length > 0 ? (
                            <button
                              type="button"
                              className="board-bar-btn is-accent"
                              onClick={handleOpenGameReview}
                              aria-label={t('play.gameReview')}
                            >
                              <BarIcon name="review" />
                              <span className="board-bar-label">{t('bar.review')}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="board-bar-btn"
                              onClick={() =>
                                game.gameMode === 'local-2p'
                                  ? game.startLocalTwoPlayer()
                                  : game.startNewGame()
                              }
                              aria-label={t('common.rematch')}
                            >
                              <BarIcon name="rematch" />
                              <span className="board-bar-label">
                                {t('common.rematch')}
                              </span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  ) : (
                    <div
                      className="unified-board-bar"
                      role="toolbar"
                      aria-label={t('play.analysisNavAria')}
                    >
                      <button
                        type="button"
                        className="board-bar-btn"
                        onClick={() => setBoardOptionsOpen(true)}
                        aria-label={t('bar.more')}
                      >
                        <BarIcon name="more" />
                        <span className="board-bar-label">{t('bar.more')}</span>
                      </button>
                      <button
                        type="button"
                        className="board-bar-btn"
                        onClick={game.goToStart}
                        disabled={game.viewIndex === 0}
                        aria-label={t('history.goStart')}
                        title={t('history.goStartHint')}
                      >
                        <BarIcon name="start" />
                        <span className="board-bar-label">{t('bar.start')}</span>
                      </button>
                      <button
                        type="button"
                        className="board-bar-btn"
                        onClick={game.stepBack}
                        disabled={game.viewIndex === 0}
                        aria-label={t('history.stepBack')}
                        title={t('history.stepBackHint')}
                      >
                        <BarIcon name="back" />
                        <span className="board-bar-label">{t('bar.back')}</span>
                      </button>
                      <button
                        type="button"
                        className="board-bar-btn"
                        onClick={game.stepForward}
                        disabled={game.viewIndex === game.moves.length}
                        aria-label={t('history.stepForward')}
                        title={t('history.stepForwardHint')}
                      >
                        <BarIcon name="forward" />
                        <span className="board-bar-label">{t('bar.forward')}</span>
                      </button>
                      <button
                        type="button"
                        className="board-bar-btn"
                        onClick={game.goToEnd}
                        disabled={game.viewIndex === game.moves.length}
                        aria-label={t('history.goEnd')}
                        title={t('history.goEndHint')}
                      >
                        <BarIcon name="end" />
                        <span className="board-bar-label">{t('bar.end')}</span>
                      </button>
                    </div>
                  )}

                  {game.liveStatus.status !== 'playing' && (
                    <div
                      className="game-status-banner"
                      role="status"
                      aria-live="polite"
                    >
                      <span className="game-status-text">
                        {localizeGameStatus(game.liveStatus, locale)}
                      </span>
                      <div className="game-status-actions">
                        {game.canUndo && !game.matchFinalized ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-xs"
                              onClick={game.undoMove}
                            >
                              {t('gameover.undoMove')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-xs"
                              onClick={handleFinalizeMatch}
                            >
                              {t('gameover.finishMatch')}
                            </button>
                          </>
                        ) : (
                          <>
                            {game.gameMode !== 'analysis' &&
                              game.moves.length > 0 && (
                                <button
                                  type="button"
                                  className="btn btn-primary btn-xs"
                                  onClick={handleOpenGameReview}
                                >
                                  {t('play.gameReview')}
                                </button>
                              )}
                            <button
                              type="button"
                              className="btn btn-secondary btn-xs"
                              disabled={
                                game.gameMode === 'lan' &&
                                (!lanConnected || lan.outgoingRematchOffer)
                              }
                              onClick={handleRematch}
                            >
                              {activeTab === 'analysis'
                                ? t('common.clearShort')
                                : game.gameMode === 'lan' &&
                                    lan.outgoingRematchOffer
                                  ? '…'
                                  : t('common.rematch')}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <aside className="sidebar-column">
                  {activeTab === 'analysis' ? (
                    <>
                      <div
                        className="sidebar-tabs"
                        role="tablist"
                        aria-label={t('play.analysisTabsAria')}
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={analysisSideTab === 'review'}
                          className={`sidebar-tab-btn ${
                            analysisSideTab === 'review' ? 'is-active' : ''
                          }`}
                          onClick={() => setAnalysisSideTab('review')}
                        >
                          {t('play.tabReview')}
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={analysisSideTab === 'moves'}
                          className={`sidebar-tab-btn ${
                            analysisSideTab === 'moves' ? 'is-active' : ''
                          }`}
                          onClick={() => setAnalysisSideTab('moves')}
                        >
                          {t('play.tabMoves', { count: game.moves.length })}
                        </button>
                      </div>

                      <div className="analysis-tools-row">
                        <button
                          type="button"
                          className="btn btn-primary btn-xs"
                          onClick={() => openImportDialog('chesscom')}
                        >
                          {t('play.chessComBtn')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          onClick={() => openImportDialog('pgn')}
                        >
                          {t('play.importBtn')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          disabled={game.displayStatus.status !== 'playing'}
                          onClick={() => {
                            if (game.playFromPosition(game.displayFen)) {
                              setAnalysisPlayers(null);
                              setHasActiveGame(true);
                              setActiveTab('play');
                            }
                          }}
                        >
                          {t('play.playFromHere')}
                        </button>
                      </div>

                      {analysisSideTab === 'review' ? (
                        <GameReviewPanel
                          status={reviewStatus}
                          progress={reviewProgress}
                          error={reviewError}
                          report={reviewReport}
                          bestLine={game.bestLine}
                          movesCount={game.moves.length}
                          viewIndex={game.viewIndex}
                          whiteLabel={analysisPlayers?.white.name}
                          blackLabel={analysisPlayers?.black.name}
                          openingLabel={openingLabel}
                          sourceUrl={analysisMeta?.sourceUrl ?? null}
                          depthMode={reviewDepthMode}
                          onChangeDepthMode={handleChangeReviewDepth}
                          autoPlaying={autoPlaying}
                          onToggleAutoPlay={toggleAutoPlay}
                          onPracticePosition={handlePracticeFromPosition}
                          onStartReview={() =>
                            startReviewForMoves(game.moves, game.initialFen)
                          }
                          onCancelReview={cancelReview}
                          onSelectPly={(ply) => {
                            setAutoPlaying(false);
                            game.goToPly(ply);
                          }}
                        />
                      ) : (
                        <>
                          <MoveHistory
                            moves={game.moves}
                            viewIndex={game.viewIndex}
                            pgn={game.pgn}
                            hidePlaybackBar={true}
                            moveBadges={reviewMoveBadges}
                            openingLabel={openingLabel}
                            onSelectPly={game.goToPly}
                            onStepBack={game.stepBack}
                            onStepForward={game.stepForward}
                            onGoToStart={game.goToStart}
                            onGoToEnd={game.goToEnd}
                          />
                          <div className="analysis-side-actions">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={game.undoMove}
                              disabled={game.moves.length === 0}
                            >
                              {t('common.undo')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setAnalysisPlayers(null);
                                game.openAnalysis([], game.orientation);
                              }}
                            >
                              {t('common.clearBoard')}
                            </button>
                          </div>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="desktop-controls-wrap">
                        <GameControls
                          gameMode={game.gameMode}
                          activeBot={game.activeBot}
                          whiteBot={game.whiteBot}
                          blackBot={game.blackBot}
                          botBattlePaused={game.botBattlePaused}
                          botBattleSpeed={game.botBattleSpeed}
                          bestLine={game.bestLine}
                          canUndo={game.canUndo}
                          canResign={
                            game.liveStatus.status === 'playing' &&
                            (game.gameMode === 'bot' ||
                              game.gameMode === 'local-2p' ||
                              game.gameMode === 'lan')
                          }
                          lanOpponentName={game.lanOpponentName}
                          lanConnected={lanConnected}
                          lanLatencyMs={lan.latencyMs}
                          lanCanOfferDraw={
                            lanConnected && game.liveStatus.status === 'playing'
                          }
                          lanOutgoingDrawOffer={lan.outgoingDrawOffer}
                          lanOutgoingRematchOffer={lan.outgoingRematchOffer}
                          onOfferDraw={lan.offerDraw}
                          onDisconnectLan={() => void handleDisconnectLan()}
                          onUndo={game.undoMove}
                          onResign={handleResign}
                          onToggleBattlePause={game.toggleBotBattlePause}
                          onCycleBattleSpeed={game.cycleBotBattleSpeed}
                          onFlipBoard={game.flipBoard}
                          onRematch={handleRematch}
                          onChangeOpponent={() => {
                            setBotsMenuMode(
                              game.gameMode === 'bot-vs-bot'
                                ? 'bot-vs-bot'
                                : 'vs-bot'
                            );
                            setActiveTab('bots');
                          }}
                        />
                      </div>

                      <MoveHistory
                        moves={game.moves}
                        viewIndex={game.viewIndex}
                        pgn={game.pgn}
                        hidePlaybackBar={true}
                        moveBadges={reviewMoveBadges}
                        openingLabel={openingLabel}
                        onSelectPly={game.goToPly}
                        onStepBack={game.stepBack}
                        onStepForward={game.stepForward}
                        onGoToStart={game.goToStart}
                        onGoToEnd={game.goToEnd}
                      />
                    </>
                  )}
                </aside>
              </main>

              <dialog
                ref={summaryDialogRef}
                className="review-summary-dialog"
                aria-labelledby="review-summary-title"
                closedby="any"
              >
                <div className="panel-header" style={{ marginBlockEnd: 10 }}>
                  <h1 id="review-summary-title" className="dialog-title">
                    {t('play.summaryTitle')}
                  </h1>
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    onClick={() => summaryDialogRef.current?.close()}
                  >
                    {t('common.close')}
                  </button>
                </div>

                <GameReviewPanel
                  status={reviewStatus}
                  progress={reviewProgress}
                  error={reviewError}
                  report={reviewReport}
                  bestLine={game.bestLine}
                  movesCount={game.moves.length}
                  viewIndex={game.viewIndex}
                  whiteLabel={analysisPlayers?.white.name}
                  blackLabel={analysisPlayers?.black.name}
                  openingLabel={openingLabel}
                  sourceUrl={analysisMeta?.sourceUrl ?? null}
                  depthMode={reviewDepthMode}
                  onChangeDepthMode={handleChangeReviewDepth}
                  autoPlaying={autoPlaying}
                  onToggleAutoPlay={toggleAutoPlay}
                  onPracticePosition={(fenBefore) => {
                    summaryDialogRef.current?.close();
                    handlePracticeFromPosition(fenBefore);
                  }}
                  onStartReview={() =>
                    startReviewForMoves(game.moves, game.initialFen)
                  }
                  onCancelReview={cancelReview}
                  onSelectPly={(ply) => {
                    setAutoPlaying(false);
                    game.goToPly(ply);
                    summaryDialogRef.current?.close();
                  }}
                />
              </dialog>
            </div>
          );
        })()}
      </div>

      <PromotionDialog
        request={game.pendingPromotion}
        onSelect={game.completePromotion}
        onCancel={game.cancelPromotion}
      />

      <ThemePickerDialog
        open={themeOpen}
        onClose={() => setThemeOpen(false)}
      />

      <ImportGameDialog
        open={importOpen}
        initialTab={importTab}
        onClose={() => setImportOpen(false)}
        onImportPgn={handleImportPgn}
        onImportChessComGame={handleImportChessComGame}
      />

      <LanLobbyDialog
        open={lanOpen}
        initialTab={lanDialogTab}
        initialJoinAddress={initialJoinAddr}
        isNative={lan.isNative}
        role={lan.role}
        status={lan.status}
        errorCode={lan.errorCode}
        errorMessage={lan.errorMessage}
        hostPort={lan.hostPort}
        addresses={lan.addresses}
        discoveredRooms={lan.discoveredRooms}
        discovering={lan.discovering}
        recentHosts={lan.recentHosts}
        playerName={lan.playerName}
        opponentName={lan.opponentName}
        sideChoice={game.sideChoice}
        timeControlId={game.timeControlId}
        onChangePlayerName={lan.setPlayerName}
        onChangeSideChoice={game.setSideChoice}
        onChangeTimeControl={game.setTimeControlId}
        onStartHosting={(port) =>
          lan.startHosting({
            port,
            sideChoice: game.sideChoice,
            timeControlId: game.timeControlId,
          })
        }
        onStopHosting={lan.stopHosting}
        onConnect={lan.connectToHost}
        onDisconnect={lan.disconnect}
        onRefreshRooms={lan.refreshRooms}
        onOpenBoard={() => setActiveTab('play')}
        onClose={() => setLanOpen(false)}
      />

      <GameOverDialog
        open={gameOverOpen}
        gameMode={game.gameMode}
        liveStatus={game.liveStatus}
        playerColor={game.playerColor}
        whitePlayer={(() => {
          const p = getPlayerBannerProps('w');
          return { name: p.name, avatar: p.avatar, elo: p.elo, isBot: p.isBot };
        })()}
        blackPlayer={(() => {
          const p = getPlayerBannerProps('b');
          return { name: p.name, avatar: p.avatar, elo: p.elo, isBot: p.isBot };
        })()}
        movesCount={game.moves.length}
        canUndo={game.canUndo}
        matchFinalized={game.matchFinalized}
        lanRematchDisabled={game.gameMode === 'lan' && !lanConnected}
        lanOutgoingRematchOffer={
          game.gameMode === 'lan' && lan.outgoingRematchOffer
        }
        onUndo={handleUndoFromPopup}
        onFinalize={handleFinalizeMatch}
        onGameReview={handleOpenGameReview}
        onRematch={handleRematch}
        onClose={() => setGameOverOpen(false)}
      />

      <BoardOptionsSheet
        open={boardOptionsOpen}
        onClose={() => setBoardOptionsOpen(false)}
        activeTab={activeTab === 'analysis' ? 'analysis' : 'play'}
        gameMode={game.gameMode}
        canResign={
          game.liveStatus.status === 'playing' &&
          (game.gameMode === 'bot' ||
            game.gameMode === 'local-2p' ||
            game.gameMode === 'lan')
        }
        canUndo={game.canUndo}
        canReview={game.gameMode !== 'analysis' && game.moves.length > 0}
        canPlayFromHere={game.displayStatus.status === 'playing'}
        soundEnabled={game.soundEnabled}
        showEvalInGame={showEvalInGame}
        lanConnected={lanConnected}
        onFlipBoard={game.flipBoard}
        onResign={handleResign}
        onRematch={handleRematch}
        onChangeOpponent={() => {
          setBotsMenuMode(
            game.gameMode === 'bot-vs-bot' ? 'bot-vs-bot' : 'vs-bot'
          );
          setActiveTab('bots');
        }}
        onOpenGameReview={handleOpenGameReview}
        onDisconnectLan={() => void handleDisconnectLan()}
        onOpenLanLobby={() => {
          setLanDialogTab('host');
          setLanOpen(true);
        }}
        onOpenChessComImport={() => openImportDialog('chesscom')}
        onOpenImport={() => openImportDialog('pgn')}
        onPlayFromHere={() => {
          if (game.playFromPosition(game.displayFen)) {
            setAnalysisPlayers(null);
            setHasActiveGame(true);
            setActiveTab('play');
          }
        }}
        onUndo={game.undoMove}
        onClearBoard={() => {
          setAnalysisPlayers(null);
          game.openAnalysis([], game.orientation);
        }}
        onToggleSound={game.toggleSound}
        onToggleShowEval={toggleShowEvalInGame}
        onOpenTheme={() => setThemeOpen(true)}
      />
    </div>
  );
}

export default App;
