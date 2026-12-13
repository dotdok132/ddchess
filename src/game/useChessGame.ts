import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  DEFAULT_BOT_ID,
  resolveBotProfile,
  type BotProfile,
} from '../engine/bots';
import { DEFAULT_ELO, clampElo } from '../engine/eloConfig';
import { ChessEngineManager } from '../engine/engineManager';
import {
  DEFAULT_POSITION,
  analyzePositionStatus,
  buildPgn,
  createChessFromMoves,
  getCapturedAndMaterial,
  getTerminalEval,
  isPromotionMove,
} from './chessHelpers';
import {
  loadSavedGames,
  saveGameRecord,
  type SavedGameRecord,
} from './gameStorage';
import type {
  EvalScore,
  MoveRecord,
  PlayerColor,
  PromotionPiece,
  PromotionRequest,
  SideChoice,
} from './types';

function resolveSideChoice(choice: SideChoice): PlayerColor {
  if (choice === 'random') {
    return Math.random() < 0.5 ? 'w' : 'b';
  }
  return choice;
}

export type GameMode = 'bot' | 'local-2p' | 'analysis';

export function useChessGame(options?: { paused?: boolean }) {
  const paused = options?.paused ?? false;
  const [gameMode, setGameMode] = useState<GameMode>('bot');
  const [moves, setMoves] = useState<MoveRecord[]>([]);
  const [viewIndex, setViewIndex] = useState<number>(0);
  const [playerColor, setPlayerColor] = useState<PlayerColor>('w');
  const [orientation, setOrientation] = useState<PlayerColor>('w');

  // Menu draft selection
  const [selectedBotId, setSelectedBotId] = useState<string>(DEFAULT_BOT_ID);
  const [customElo, setCustomEloState] = useState<number>(DEFAULT_ELO);
  const [sideChoice, setSideChoice] = useState<SideChoice>('w');

  // Locked opponent for the active match (cannot be edited mid-game)
  const [activeBot, setActiveBot] = useState<BotProfile>(() =>
    resolveBotProfile(DEFAULT_BOT_ID, DEFAULT_ELO)
  );

  const [engineReady, setEngineReady] = useState<boolean>(false);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [botThinking, setBotThinking] = useState<boolean>(false);
  const [evalScore, setEvalScore] = useState<EvalScore>({ type: 'cp', value: 20 });
  const [bestLine, setBestLine] = useState<string[]>([]);
  const [pendingPromotion, setPendingPromotion] =
    useState<PromotionRequest | null>(null);
  const [savedGames, setSavedGames] = useState<SavedGameRecord[]>(() =>
    loadSavedGames()
  );

  const engineRef = useRef<ChessEngineManager | null>(null);
  const botRunIdRef = useRef<number>(0);
  const gameIdRef = useRef<string>(`g-${Date.now()}`);
  const savedCurrentGameRef = useRef<boolean>(false);

  // Initialize dual Stockfish WASM workers once (StrictMode-safe)
  useEffect(() => {
    let active = true;
    const manager = new ChessEngineManager();
    engineRef.current = manager;

    manager
      .init()
      .then(() => {
        if (!active) return;
        setEngineReady(true);
        setEngineError(null);
      })
      .catch((err) => {
        if (!active) return;
        setEngineError(
          err instanceof Error ? err.message : 'Не удалось запустить Stockfish WASM'
        );
      });

    return () => {
      active = false;
      manager.terminate();
      if (engineRef.current === manager) {
        engineRef.current = null;
      }
    };
  }, []);

  const isViewingHistory = viewIndex < moves.length;

  const displayedMoves = useMemo(
    () => moves.slice(0, viewIndex),
    [moves, viewIndex]
  );

  const displayChess = useMemo(
    () => createChessFromMoves(displayedMoves),
    [displayedMoves]
  );

  const liveChess = useMemo(() => createChessFromMoves(moves), [moves]);

  const displayFen =
    viewIndex === 0 ? DEFAULT_POSITION : moves[viewIndex - 1].fenAfter;
  const liveFen =
    moves.length === 0 ? DEFAULT_POSITION : moves[moves.length - 1].fenAfter;

  const displayStatus = useMemo(
    () => analyzePositionStatus(displayChess),
    [displayChess]
  );

  const liveStatus = useMemo(
    () => analyzePositionStatus(liveChess),
    [liveChess]
  );

  const lastDisplayedMove =
    viewIndex > 0 ? moves[viewIndex - 1] : null;

  const capturedSummary = useMemo(
    () => getCapturedAndMaterial(displayFen),
    [displayFen]
  );

  const selectedBot = useMemo(
    () => resolveBotProfile(selectedBotId, customElo),
    [selectedBotId, customElo]
  );

  const pgn = useMemo(() => {
    const oppName =
      gameMode === 'bot'
        ? activeBot.name
        : gameMode === 'local-2p'
          ? 'Игрок 2'
          : 'Анализ';
    const oppElo = gameMode === 'bot' ? activeBot.elo : 0;
    return buildPgn(moves, playerColor, oppElo, liveStatus, oppName);
  }, [gameMode, moves, playerColor, activeBot.elo, activeBot.name, liveStatus]);

  const canHumanInteract =
    !isViewingHistory &&
    !botThinking &&
    liveStatus.status === 'playing' &&
    (gameMode !== 'bot' || liveStatus.turn === playerColor);

  // Auto-save finished bot or 2P games locally for later analysis
  useEffect(() => {
    if (
      gameMode === 'analysis' ||
      moves.length === 0 ||
      liveStatus.status === 'playing' ||
      savedCurrentGameRef.current
    ) {
      return;
    }

    savedCurrentGameRef.current = true;
    const result: SavedGameRecord['result'] =
      liveStatus.status === 'checkmate'
        ? liveStatus.winner === 'w'
          ? '1-0'
          : '0-1'
        : '1/2-1/2';

    const updated = saveGameRecord({
      id: gameIdRef.current,
      dateIso: new Date().toISOString(),
      opponentName: gameMode === 'bot' ? activeBot.name : 'Игрок 2 (локально)',
      opponentElo: gameMode === 'bot' ? activeBot.elo : null,
      playerColor,
      mode: gameMode,
      result,
      statusLabel: liveStatus.label,
      finalFen: liveFen,
      moves,
    });
    setSavedGames(updated);
  }, [
    gameMode,
    moves,
    liveStatus,
    liveFen,
    activeBot.name,
    activeBot.elo,
    playerColor,
  ]);

  // Effect 1: Live Eval Bar analysis for whichever position is currently viewed
  useEffect(() => {
    if (paused) {
      engineRef.current?.stopAnalysis();
      return;
    }

    const terminal = getTerminalEval(displayStatus);
    if (terminal) {
      engineRef.current?.stopAnalysis();
      setEvalScore(terminal);
      setBestLine([]);
      return;
    }

    if (!engineReady || !engineRef.current) return;

    let cancelled = false;
    engineRef.current
      .analyzePosition(displayFen, (update) => {
        if (cancelled) return;
        setEvalScore({
          ...update.score,
          depth: update.depth,
        });
        setBestLine(update.bestLine);
      })
      .catch(() => {
        // Analysis errors on cancelled/restarted positions are non-fatal
      });

    return () => {
      cancelled = true;
    };
  }, [paused, displayFen, displayStatus, engineReady]);

  // Effect 2: Bot move execution when live position belongs to the bot
  useEffect(() => {
    if (paused || gameMode !== 'bot') {
      botRunIdRef.current++;
      engineRef.current?.stopBot();
      setBotThinking(false);
      return;
    }

    if (
      !engineReady ||
      !engineRef.current ||
      isViewingHistory ||
      liveStatus.status !== 'playing' ||
      liveStatus.turn === playerColor
    ) {
      return;
    }

    const runId = ++botRunIdRef.current;
    setBotThinking(true);

    engineRef.current
      .computeBotMove(liveFen, activeBot.elo)
      .then((uciMove) => {
        if (botRunIdRef.current !== runId || !uciMove) {
          if (botRunIdRef.current === runId) setBotThinking(false);
          return;
        }

        const from = uciMove.slice(0, 2) as Square;
        const to = uciMove.slice(2, 4) as Square;
        const promotion = uciMove[4] as PromotionPiece | undefined;

        const chess = new Chess(liveFen);
        const result = chess.move({ from, to, promotion });
        if (!result) {
          setBotThinking(false);
          return;
        }

        const record: MoveRecord = {
          ply: moves.length + 1,
          san: result.san,
          uci: `${result.from}${result.to}${result.promotion ?? ''}`,
          from: result.from,
          to: result.to,
          color: result.color,
          piece: result.piece,
          captured: result.captured,
          promotion: result.promotion as PromotionPiece | undefined,
          fenAfter: chess.fen(),
        };

        setMoves((prev) => {
          const next = [...prev, record];
          setViewIndex(next.length);
          return next;
        });
        setBotThinking(false);
      })
      .catch(() => {
        if (botRunIdRef.current === runId) {
          setBotThinking(false);
        }
      });
  }, [
    paused,
    gameMode,
    engineReady,
    isViewingHistory,
    liveStatus.status,
    liveStatus.turn,
    playerColor,
    liveFen,
    activeBot.elo,
    moves.length,
  ]);

  const commitHumanMove = useCallback(
    (from: Square, to: Square, promotion?: PromotionPiece): boolean => {
      const chess = new Chess(liveFen);
      try {
        const result = chess.move({ from, to, promotion });
        if (!result) return false;

        const record: MoveRecord = {
          ply: moves.length + 1,
          san: result.san,
          uci: `${result.from}${result.to}${result.promotion ?? ''}`,
          from: result.from,
          to: result.to,
          color: result.color,
          piece: result.piece,
          captured: result.captured,
          promotion: result.promotion as PromotionPiece | undefined,
          fenAfter: chess.fen(),
        };

        setMoves((prev) => {
          const next = [...prev, record];
          setViewIndex(next.length);
          return next;
        });
        setPendingPromotion(null);
        return true;
      } catch {
        return false;
      }
    },
    [liveFen, moves.length]
  );

  const makeHumanMove = useCallback(
    (from: Square, to: Square, promotion?: PromotionPiece): boolean => {
      if (!canHumanInteract) return false;

      if (!promotion && isPromotionMove(liveFen, from, to)) {
        setPendingPromotion({ from, to, color: liveStatus.turn });
        return false;
      }

      return commitHumanMove(from, to, promotion);
    },
    [canHumanInteract, liveFen, liveStatus.turn, commitHumanMove]
  );

  const completePromotion = useCallback(
    (piece: PromotionPiece) => {
      if (!pendingPromotion) return;
      commitHumanMove(pendingPromotion.from, pendingPromotion.to, piece);
    },
    [pendingPromotion, commitHumanMove]
  );

  const cancelPromotion = useCallback(() => {
    setPendingPromotion(null);
  }, []);

  const resetBoardSession = useCallback(() => {
    botRunIdRef.current++;
    engineRef.current?.stopBot();
    setBotThinking(false);
    setPendingPromotion(null);
    gameIdRef.current = `g-${Date.now()}`;
    savedCurrentGameRef.current = false;
    setBestLine([]);
    setEvalScore({ type: 'cp', value: 20 });
  }, []);

  const startNewGame = useCallback(
    (options?: { bot?: BotProfile; side?: SideChoice }) => {
      resetBoardSession();
      const nextSideChoice = options?.side ?? sideChoice;
      const nextColor = resolveSideChoice(nextSideChoice);
      const nextBot = options?.bot ?? activeBot;

      setGameMode('bot');
      setSideChoice(nextSideChoice);
      setPlayerColor(nextColor);
      setOrientation(nextColor);
      setActiveBot(nextBot);
      setMoves([]);
      setViewIndex(0);
    },
    [resetBoardSession, sideChoice, activeBot]
  );

  const startLocalTwoPlayer = useCallback(() => {
    resetBoardSession();
    setGameMode('local-2p');
    setPlayerColor('w');
    setOrientation('w');
    setMoves([]);
    setViewIndex(0);
  }, [resetBoardSession]);

  const openAnalysis = useCallback(
    (initialMoves?: MoveRecord[], initialOrientation: PlayerColor = 'w') => {
      resetBoardSession();
      const nextMoves = initialMoves ? [...initialMoves] : [];
      setGameMode('analysis');
      setPlayerColor('w');
      setOrientation(initialOrientation);
      setMoves(nextMoves);
      setViewIndex(nextMoves.length);
    },
    [resetBoardSession]
  );

  const undoMove = useCallback(() => {
    if (moves.length === 0) return;

    botRunIdRef.current++;
    engineRef.current?.stopBot();
    setBotThinking(false);
    setPendingPromotion(null);

    const lastMove = moves[moves.length - 1];
    const pliesToRemove =
      gameMode === 'bot' && lastMove.color !== playerColor && moves.length >= 2
        ? 2
        : 1;
    const nextLength = Math.max(0, moves.length - pliesToRemove);

    setMoves((prev) => prev.slice(0, nextLength));
    setViewIndex(nextLength);
  }, [moves, gameMode, playerColor]);

  const setCustomElo = useCallback((nextElo: number) => {
    setCustomEloState(clampElo(nextElo));
  }, []);

  const flipBoard = useCallback(() => {
    setOrientation((prev) => (prev === 'w' ? 'b' : 'w'));
  }, []);

  const goToPly = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(moves.length, index));
      setViewIndex(clamped);
    },
    [moves.length]
  );

  const stepBack = useCallback(() => {
    setViewIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const stepForward = useCallback(() => {
    setViewIndex((prev) => Math.min(moves.length, prev + 1));
  }, [moves.length]);

  const goToStart = useCallback(() => {
    setViewIndex(0);
  }, []);

  const goToEnd = useCallback(() => {
    setViewIndex(moves.length);
  }, [moves.length]);

  return {
    // Board & history state
    gameMode,
    moves,
    viewIndex,
    isViewingHistory,
    displayFen,
    displayStatus,
    liveStatus,
    lastDisplayedMove,
    capturedSummary,
    pgn,
    savedGames,

    // Player & bot state
    playerColor,
    orientation,
    sideChoice,
    activeBot,
    selectedBotId,
    customElo,
    selectedBot,
    canHumanInteract,
    pendingPromotion,

    // Engine status
    engineReady,
    engineError,
    botThinking,
    evalScore,
    bestLine,

    // Actions
    makeHumanMove,
    completePromotion,
    cancelPromotion,
    startNewGame,
    startLocalTwoPlayer,
    openAnalysis,
    undoMove,
    setSelectedBotId,
    setCustomElo,
    setSideChoice,
    flipBoard,
    goToPly,
    stepBack,
    stepForward,
    goToStart,
    goToEnd,
  };
}
