import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  DEFAULT_BOT_ID,
  resolveBotProfile,
  type BotProfile,
} from '../engine/bots';
import {
  detectBotReactionEvent,
  type BotBattleSpeed,
  type BotReactionEvent,
} from '../engine/botPersonality';
import { DEFAULT_ELO, clampElo } from '../engine/eloConfig';
import { ChessEngineManager } from '../engine/engineManager';
import {
  loadBotProgress,
  recordBotResult,
  type BotProgressMap,
} from './botProgress';
import {
  DEFAULT_POSITION,
  analyzePositionStatus,
  buildPgn,
  computeUndoTargetLength,
  createChessFromMoves,
  getCapturedAndMaterial,
  getTerminalEval,
  isPromotionMove,
  parseImportedGame,
  type ParseImportedGameResult,
} from './chessHelpers';
import {
  clearActiveGameSnapshot,
  deleteSavedGameRecord,
  loadActiveGameSnapshot,
  loadSavedGames,
  saveActiveGameSnapshot,
  saveGameRecord,
  type SavedGameRecord,
} from './gameStorage';
import { detectOpening } from './openings';
import {
  classifyMoveSound,
  loadSoundEnabled,
  playChessSound,
  saveSoundEnabled,
} from './soundEffects';
import {
  DEFAULT_TIME_CONTROL,
  getTimeControl,
  type TimeControlId,
} from './timeControl';
import type {
  EvalScore,
  GameStatusInfo,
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

export type GameMode = 'bot' | 'bot-vs-bot' | 'local-2p' | 'lan' | 'analysis';

export interface BotChatterMessage {
  bot: BotProfile;
  event: BotReactionEvent;
  variant: number;
  ply: number;
}

export interface UseChessGameOptions {
  paused?: boolean;
  lanPeerConnected?: boolean;
  onLanMoveCommitted?: (
    record: MoveRecord,
    clocksMs: { w: number; b: number }
  ) => void;
  onLanTimeout?: (loser: PlayerColor) => void;
}

export function useChessGame(options?: UseChessGameOptions) {
  const paused = options?.paused ?? false;
  const lanPeerConnected = options?.lanPeerConnected ?? true;
  const [restoredSnapshot] = useState(() => loadActiveGameSnapshot());
  const hasRestoredGame = Boolean(restoredSnapshot);

  const [gameMode, setGameMode] = useState<GameMode>(
    () => restoredSnapshot?.gameMode ?? 'bot'
  );
  const [initialFen, setInitialFen] = useState<string>(
    () => restoredSnapshot?.initialFen || DEFAULT_POSITION
  );
  const [moves, setMoves] = useState<MoveRecord[]>(
    () => restoredSnapshot?.moves ?? []
  );
  const [viewIndex, setViewIndex] = useState<number>(
    () => restoredSnapshot?.moves.length ?? 0
  );
  const [playerColor, setPlayerColor] = useState<PlayerColor>(
    () => restoredSnapshot?.playerColor ?? 'w'
  );
  const [orientation, setOrientation] = useState<PlayerColor>(
    () => restoredSnapshot?.orientation ?? 'w'
  );

  // Menu draft selection
  const [selectedBotId, setSelectedBotId] = useState<string>(
    () => restoredSnapshot?.activeBotId ?? DEFAULT_BOT_ID
  );
  const [whiteBotId, setWhiteBotId] = useState<string>(
    () => restoredSnapshot?.whiteBotId ?? 'tal'
  );
  const [blackBotId, setBlackBotId] = useState<string>(
    () => restoredSnapshot?.blackBotId ?? 'fischer'
  );
  const [customElo, setCustomEloState] = useState<number>(
    () => restoredSnapshot?.customElo ?? DEFAULT_ELO
  );
  const [sideChoice, setSideChoice] = useState<SideChoice>('w');
  const [timeControlId, setTimeControlId] = useState<TimeControlId>(
    () => restoredSnapshot?.timeControlId ?? DEFAULT_TIME_CONTROL
  );
  const [activeTimeControlId, setActiveTimeControlId] = useState<TimeControlId>(
    () => restoredSnapshot?.timeControlId ?? DEFAULT_TIME_CONTROL
  );
  const [clocksMs, setClocksMs] = useState<{ w: number; b: number }>(
    () => restoredSnapshot?.clocksMs ?? { w: 0, b: 0 }
  );
  const [forcedOutcome, setForcedOutcome] = useState<{
    status: 'resigned' | 'timeout' | 'draw_agreed';
    winner: PlayerColor | null;
  } | null>(() => restoredSnapshot?.forcedOutcome ?? null);
  const [matchFinalized, setMatchFinalized] = useState<boolean>(() =>
    Boolean(restoredSnapshot?.savedFinished)
  );
  const [lanOpponentName, setLanOpponentName] = useState<string>('Opponent');

  // Locked opponent(s) for the active match (cannot be edited mid-game)
  const [activeBot, setActiveBot] = useState<BotProfile>(() =>
    resolveBotProfile(
      restoredSnapshot?.activeBotId ?? DEFAULT_BOT_ID,
      restoredSnapshot?.customElo ?? DEFAULT_ELO
    )
  );
  const [whiteBot, setWhiteBot] = useState<BotProfile>(() =>
    resolveBotProfile(
      restoredSnapshot?.whiteBotId ?? 'tal',
      restoredSnapshot?.customElo ?? DEFAULT_ELO
    )
  );
  const [blackBot, setBlackBot] = useState<BotProfile>(() =>
    resolveBotProfile(
      restoredSnapshot?.blackBotId ?? 'fischer',
      restoredSnapshot?.customElo ?? DEFAULT_ELO
    )
  );
  const [botBattlePaused, setBotBattlePaused] = useState<boolean>(false);
  const [botBattleSpeed, setBotBattleSpeed] = useState<BotBattleSpeed>(
    () => restoredSnapshot?.botBattleSpeed ?? 'normal'
  );
  const [botChatter, setBotChatter] = useState<BotChatterMessage | null>(null);

  const [engineReady, setEngineReady] = useState<boolean>(false);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [botThinking, setBotThinking] = useState<boolean>(false);
  const [evalScore, setEvalScore] = useState<EvalScore>({
    type: 'cp',
    value: 20,
  });
  const [bestLine, setBestLine] = useState<string[]>([]);
  const [pendingPromotion, setPendingPromotion] =
    useState<PromotionRequest | null>(null);
  const [savedGames, setSavedGames] = useState<SavedGameRecord[]>(() =>
    loadSavedGames()
  );
  const [botProgress, setBotProgress] = useState<BotProgressMap>(() =>
    loadBotProgress()
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    loadSoundEnabled()
  );

  const engineRef = useRef<ChessEngineManager | null>(null);
  const botRunIdRef = useRef<number>(0);
  const gameIdRef = useRef<string>(
    restoredSnapshot?.gameId ?? `g-${Date.now()}`
  );
  const savedCurrentGameRef = useRef<boolean>(
    restoredSnapshot?.savedFinished ?? false
  );
  const finishedSoundPlayedRef = useRef<boolean>(
    Boolean(restoredSnapshot?.savedFinished || restoredSnapshot?.forcedOutcome)
  );
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const clocksMsRef = useRef<{ w: number; b: number }>(clocksMs);
  clocksMsRef.current = clocksMs;
  const onLanMoveCommittedRef = useRef(options?.onLanMoveCommitted);
  onLanMoveCommittedRef.current = options?.onLanMoveCommitted;
  const onLanTimeoutRef = useRef(options?.onLanTimeout);
  onLanTimeoutRef.current = options?.onLanTimeout;
  const localTimeoutEmittedRef = useRef<boolean>(false);

  const activeTimeControl = useMemo(
    () => getTimeControl(activeTimeControlId),
    [activeTimeControlId]
  );

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      saveSoundEnabled(next);
      return next;
    });
  }, []);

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
          err instanceof Error
            ? err.message
            : 'Не удалось запустить Stockfish WASM'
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
    () => createChessFromMoves(displayedMoves, initialFen),
    [displayedMoves, initialFen]
  );

  const liveChess = useMemo(
    () => createChessFromMoves(moves, initialFen),
    [moves, initialFen]
  );

  const displayFen =
    viewIndex === 0 ? initialFen : moves[viewIndex - 1].fenAfter;
  const liveFen =
    moves.length === 0 ? initialFen : moves[moves.length - 1].fenAfter;

  const displayStatus = useMemo(
    () => analyzePositionStatus(displayChess),
    [displayChess]
  );

  const baseLiveStatus = useMemo(
    () => analyzePositionStatus(liveChess),
    [liveChess]
  );

  const liveStatus = useMemo<GameStatusInfo>(() => {
    if (forcedOutcome && baseLiveStatus.status === 'playing') {
      if (forcedOutcome.status === 'draw_agreed') {
        return {
          ...baseLiveStatus,
          status: 'draw_agreed',
          winner: null,
          label: 'Ничья по соглашению',
        };
      }
      const winnerLabel = forcedOutcome.winner === 'w' ? 'белых' : 'чёрных';
      return {
        ...baseLiveStatus,
        status: forcedOutcome.status,
        winner: forcedOutcome.winner,
        label:
          forcedOutcome.status === 'resigned'
            ? `Сдача — победа ${winnerLabel}`
            : `Время вышло — победа ${winnerLabel}`,
      };
    }
    return baseLiveStatus;
  }, [forcedOutcome, baseLiveStatus]);

  const lastDisplayedMove =
    viewIndex > 0 ? moves[viewIndex - 1] : null;

  const capturedSummary = useMemo(
    () => getCapturedAndMaterial(displayFen),
    [displayFen]
  );

  const opening = useMemo(
    () => detectOpening(displayedMoves, initialFen),
    [displayedMoves, initialFen]
  );

  const selectedBot = useMemo(
    () => resolveBotProfile(selectedBotId, customElo),
    [selectedBotId, customElo]
  );

  const selectedWhiteBot = useMemo(
    () => resolveBotProfile(whiteBotId, customElo),
    [whiteBotId, customElo]
  );

  const selectedBlackBot = useMemo(
    () => resolveBotProfile(blackBotId, customElo),
    [blackBotId, customElo]
  );

  const pgn = useMemo(() => {
    if (gameMode === 'bot-vs-bot') {
      return buildPgn(
        moves,
        'w',
        0,
        liveStatus,
        whiteBot.name,
        `${whiteBot.name} (${whiteBot.elo})`,
        `${blackBot.name} (${blackBot.elo})`,
        initialFen
      );
    }
    const oppName =
      gameMode === 'bot'
        ? activeBot.name
        : gameMode === 'lan'
          ? lanOpponentName
          : gameMode === 'local-2p'
            ? 'Игрок 2'
            : 'Анализ';
    const oppElo = gameMode === 'bot' ? activeBot.elo : 0;
    return buildPgn(
      moves,
      playerColor,
      oppElo,
      liveStatus,
      oppName,
      undefined,
      undefined,
      initialFen
    );
  }, [
    gameMode,
    moves,
    playerColor,
    activeBot.elo,
    activeBot.name,
    lanOpponentName,
    whiteBot.name,
    whiteBot.elo,
    blackBot.name,
    blackBot.elo,
    liveStatus,
    initialFen,
  ]);

  const canHumanInteract =
    !isViewingHistory &&
    !botThinking &&
    liveStatus.status === 'playing' &&
    gameMode !== 'bot-vs-bot' &&
    (gameMode === 'lan'
      ? liveStatus.turn === playerColor && lanPeerConnected
      : gameMode !== 'bot' || liveStatus.turn === playerColor);

  // Live chess clock countdown when a timed control is active (starts after 1st move)
  useEffect(() => {
    if (
      activeTimeControl.initialMs <= 0 ||
      paused ||
      gameMode === 'analysis' ||
      (gameMode === 'bot-vs-bot' && botBattlePaused) ||
      moves.length === 0 ||
      liveStatus.status !== 'playing'
    ) {
      return;
    }

    const activeTurn = liveStatus.turn;
    let lastTick = Date.now();

    const timer = setInterval(() => {
      const now = Date.now();
      const delta = now - lastTick;
      lastTick = now;
      if (delta <= 0) return;

      setClocksMs((prev) => {
        const remaining = prev[activeTurn] - delta;
        if (remaining <= 0) {
          botRunIdRef.current++;
          engineRef.current?.stopBot();
          setBotThinking(false);
          setPendingPromotion(null);
          setForcedOutcome({
            status: 'timeout',
            winner: activeTurn === 'w' ? 'b' : 'w',
          });
          if (gameMode === 'lan' && !localTimeoutEmittedRef.current) {
            localTimeoutEmittedRef.current = true;
            queueMicrotask(() => {
              onLanTimeoutRef.current?.(activeTurn);
            });
          }
          return { ...prev, [activeTurn]: 0 };
        }
        return { ...prev, [activeTurn]: remaining };
      });
    }, 100);

    return () => clearInterval(timer);
  }, [
    activeTimeControl.initialMs,
    paused,
    gameMode,
    botBattlePaused,
    moves.length,
    liveStatus.status,
    liveStatus.turn,
  ]);

  const undoPlan = useMemo(
    () =>
      computeUndoTargetLength({
        gameMode,
        moves,
        playerColor,
        matchFinalized,
        hasForcedOutcome: forcedOutcome !== null,
        baseTurn: baseLiveStatus.turn,
      }),
    [
      gameMode,
      moves,
      playerColor,
      matchFinalized,
      forcedOutcome,
      baseLiveStatus.turn,
    ]
  );

  const canUndo = undoPlan.allowed;

  const finalizeMatch = useCallback(() => {
    if (gameMode === 'analysis' || liveStatus.status === 'playing') {
      return;
    }

    setMatchFinalized(true);

    if (
      savedCurrentGameRef.current ||
      (moves.length === 0 && initialFen === DEFAULT_POSITION)
    ) {
      return;
    }

    savedCurrentGameRef.current = true;
    const isDecisive =
      liveStatus.status === 'checkmate' ||
      liveStatus.status === 'resigned' ||
      liveStatus.status === 'timeout';

    const result: SavedGameRecord['result'] = isDecisive
      ? liveStatus.winner === 'w'
        ? '1-0'
        : '0-1'
      : '1/2-1/2';

    if (gameMode === 'bot' && initialFen === DEFAULT_POSITION) {
      const outcome: 'win' | 'draw' | 'loss' = !isDecisive
        ? 'draw'
        : liveStatus.winner === playerColor
          ? 'win'
          : 'loss';
      setBotProgress(recordBotResult(activeBot.id, outcome));
    }

    const updated = saveGameRecord({
      id: gameIdRef.current,
      dateIso: new Date().toISOString(),
      opponentName:
        gameMode === 'bot'
          ? activeBot.name
          : gameMode === 'bot-vs-bot'
            ? `${whiteBot.name} vs ${blackBot.name}`
            : gameMode === 'lan'
              ? lanOpponentName
              : 'Игрок 2 (локально)',
      opponentElo: gameMode === 'bot' ? activeBot.elo : null,
      playerColor: gameMode === 'bot-vs-bot' ? 'w' : playerColor,
      mode: gameMode,
      result,
      statusLabel: liveStatus.label,
      initialFen: initialFen !== DEFAULT_POSITION ? initialFen : undefined,
      finalFen: liveFen,
      moves,
    });
    setSavedGames(updated);
  }, [
    gameMode,
    moves,
    liveStatus,
    liveFen,
    initialFen,
    activeBot.id,
    activeBot.name,
    activeBot.elo,
    lanOpponentName,
    whiteBot.name,
    blackBot.name,
    playerColor,
  ]);

  // Play end-of-game sound on terminal states; auto-finalize only for bot-vs-bot and LAN.
  // Offline bot and local-2p matches wait for explicit finalization so players can undo and try variations.
  useEffect(() => {
    if (gameMode === 'analysis' || liveStatus.status === 'playing') {
      return;
    }

    if (!finishedSoundPlayedRef.current) {
      finishedSoundPlayedRef.current = true;
      if (liveStatus.winner) {
        if (gameMode === 'bot' || gameMode === 'lan') {
          playChessSound(
            liveStatus.winner === playerColor ? 'win' : 'loss',
            soundEnabledRef.current
          );
        } else {
          playChessSound('win', soundEnabledRef.current);
        }
      } else {
        playChessSound('draw', soundEnabledRef.current);
      }
    }

    if (gameMode === 'bot-vs-bot' || gameMode === 'lan') {
      finalizeMatch();
    }
  }, [gameMode, liveStatus.status, liveStatus.winner, playerColor, finalizeMatch]);

  // Persist active game session across page reloads
  useEffect(() => {
    if (gameMode === 'analysis' || gameMode === 'lan') return;
    if (moves.length === 0 && initialFen === DEFAULT_POSITION && !forcedOutcome) {
      return;
    }
    saveActiveGameSnapshot({
      gameId: gameIdRef.current,
      gameMode,
      initialFen,
      moves,
      playerColor,
      orientation,
      activeBotId: activeBot.id,
      whiteBotId: whiteBot.id,
      blackBotId: blackBot.id,
      customElo,
      botBattleSpeed,
      timeControlId: activeTimeControlId,
      clocksMs,
      forcedOutcome:
        forcedOutcome && forcedOutcome.winner !== null && forcedOutcome.status !== 'draw_agreed'
          ? { status: forcedOutcome.status, winner: forcedOutcome.winner }
          : null,
      savedFinished: savedCurrentGameRef.current,
    });
  }, [
    gameMode,
    initialFen,
    moves,
    playerColor,
    orientation,
    activeBot.id,
    whiteBot.id,
    blackBot.id,
    customElo,
    botBattleSpeed,
    activeTimeControlId,
    clocksMs,
    forcedOutcome,
  ]);

  // Effect 1: Live Eval Bar analysis for whichever position is currently viewed
  useEffect(() => {
    if (paused || (gameMode === 'lan' && liveStatus.status === 'playing')) {
      engineRef.current?.stopAnalysis();
      if (gameMode === 'lan' && liveStatus.status === 'playing') {
        setEvalScore({ type: 'cp', value: 0 });
        setBestLine([]);
      }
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
  }, [paused, gameMode, liveStatus.status, displayFen, displayStatus, engineReady]);

  // Effect 2: Bot move execution when live position belongs to a bot
  useEffect(() => {
    const isBotMode = gameMode === 'bot';
    const isBattleMode = gameMode === 'bot-vs-bot';

    if (
      paused ||
      (!isBotMode && !isBattleMode) ||
      (isBattleMode && botBattlePaused)
    ) {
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
      (isBotMode && liveStatus.turn === playerColor)
    ) {
      return;
    }

    const turnBot = isBattleMode
      ? liveStatus.turn === 'w'
        ? whiteBot
        : blackBot
      : activeBot;
    const lastMoveUci =
      moves.length > 0 ? moves[moves.length - 1].uci : null;

    const runId = ++botRunIdRef.current;
    setBotThinking(true);

    engineRef.current
      .computeBotMove(liveFen, turnBot, {
        ply: moves.length,
        lastMoveUci,
        speed: isBattleMode ? botBattleSpeed : 'normal',
      })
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

        const nextStatus = analyzePositionStatus(chess);
        playChessSound(
          classifyMoveSound(record, nextStatus),
          soundEnabledRef.current
        );

        const event = detectBotReactionEvent(record, nextStatus, true);
        if (event) {
          setBotChatter({
            bot: turnBot,
            event,
            variant: Math.floor(Math.random() * 6),
            ply: record.ply,
          });
        }

        if (
          activeTimeControl.initialMs > 0 &&
          activeTimeControl.incrementMs > 0
        ) {
          setClocksMs((prev) => ({
            ...prev,
            [record.color]: prev[record.color] + activeTimeControl.incrementMs,
          }));
        }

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
    botBattlePaused,
    botBattleSpeed,
    engineReady,
    isViewingHistory,
    liveStatus.status,
    liveStatus.turn,
    playerColor,
    liveFen,
    activeBot,
    whiteBot,
    blackBot,
    moves,
    activeTimeControl.initialMs,
    activeTimeControl.incrementMs,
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

        const nextStatus = analyzePositionStatus(chess);
        playChessSound(
          classifyMoveSound(record, nextStatus),
          soundEnabledRef.current
        );

        if (gameMode === 'bot') {
          const event = detectBotReactionEvent(record, nextStatus, false);
          if (event) {
            setBotChatter({
              bot: activeBot,
              event,
              variant: Math.floor(Math.random() * 6),
              ply: record.ply,
            });
          }
        }

        const nextClocks =
          activeTimeControl.initialMs > 0 && activeTimeControl.incrementMs > 0
            ? {
                ...clocksMsRef.current,
                [record.color]:
                  clocksMsRef.current[record.color] +
                  activeTimeControl.incrementMs,
              }
            : clocksMsRef.current;

        if (
          activeTimeControl.initialMs > 0 &&
          activeTimeControl.incrementMs > 0
        ) {
          setClocksMs(nextClocks);
        }

        setMoves((prev) => {
          const next = [...prev, record];
          setViewIndex(next.length);
          return next;
        });
        setPendingPromotion(null);
        if (gameMode === 'lan') {
          onLanMoveCommittedRef.current?.(record, nextClocks);
        }
        return true;
      } catch {
        return false;
      }
    },
    [
      liveFen,
      moves.length,
      gameMode,
      activeBot,
      activeTimeControl.initialMs,
      activeTimeControl.incrementMs,
    ]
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
    setBotBattlePaused(false);
    setBotChatter(null);
    setPendingPromotion(null);
    setForcedOutcome(null);
    setMatchFinalized(false);
    localTimeoutEmittedRef.current = false;
    gameIdRef.current = `g-${Date.now()}`;
    savedCurrentGameRef.current = false;
    finishedSoundPlayedRef.current = false;
    setBestLine([]);
    setEvalScore({ type: 'cp', value: 20 });
  }, []);

  const startNewGame = useCallback(
    (options?: {
      bot?: BotProfile;
      side?: SideChoice;
      timeControl?: TimeControlId;
    }) => {
      resetBoardSession();
      clearActiveGameSnapshot();
      const nextSideChoice = options?.side ?? sideChoice;
      const nextColor = resolveSideChoice(nextSideChoice);
      const nextBot = options?.bot ?? activeBot;
      const nextTcId = options?.timeControl ?? timeControlId;
      const tc = getTimeControl(nextTcId);

      setInitialFen(DEFAULT_POSITION);
      setGameMode('bot');
      setSideChoice(nextSideChoice);
      setPlayerColor(nextColor);
      setOrientation(nextColor);
      setActiveBot(nextBot);
      setActiveTimeControlId(nextTcId);
      setClocksMs({ w: tc.initialMs, b: tc.initialMs });
      setBotChatter({ bot: nextBot, event: 'opening', variant: 0, ply: 0 });
      setMoves([]);
      setViewIndex(0);
      playChessSound('gameStart', soundEnabledRef.current);
    },
    [resetBoardSession, sideChoice, activeBot, timeControlId]
  );

  const startBotVsBot = useCallback(
    (options?: {
      whiteBot?: BotProfile;
      blackBot?: BotProfile;
      speed?: BotBattleSpeed;
      timeControl?: TimeControlId;
    }) => {
      resetBoardSession();
      clearActiveGameSnapshot();
      const nextWhite = options?.whiteBot ?? whiteBot;
      const nextBlack = options?.blackBot ?? blackBot;
      const nextTcId = options?.timeControl ?? timeControlId;
      const tc = getTimeControl(nextTcId);

      setInitialFen(DEFAULT_POSITION);
      setGameMode('bot-vs-bot');
      setPlayerColor('w');
      setOrientation('w');
      setWhiteBot(nextWhite);
      setBlackBot(nextBlack);
      setActiveTimeControlId(nextTcId);
      setClocksMs({ w: tc.initialMs, b: tc.initialMs });
      if (options?.speed) {
        setBotBattleSpeed(options.speed);
      }
      setBotBattlePaused(false);
      setBotChatter({ bot: nextWhite, event: 'opening', variant: 0, ply: 0 });
      setMoves([]);
      setViewIndex(0);
      playChessSound('gameStart', soundEnabledRef.current);
    },
    [resetBoardSession, whiteBot, blackBot, timeControlId]
  );

  const toggleBotBattlePause = useCallback(() => {
    setBotBattlePaused((prev) => {
      const next = !prev;
      if (next) {
        botRunIdRef.current++;
        engineRef.current?.stopBot();
        setBotThinking(false);
      }
      return next;
    });
  }, []);

  const cycleBotBattleSpeed = useCallback(() => {
    setBotBattleSpeed((prev) =>
      prev === 'slow' ? 'normal' : prev === 'normal' ? 'fast' : 'slow'
    );
  }, []);

  const swapBattleBots = useCallback(() => {
    setWhiteBotId((prevW) => {
      setBlackBotId(prevW);
      return blackBotId;
    });
  }, [blackBotId]);

  const startLocalTwoPlayer = useCallback(
    (timeControl?: TimeControlId) => {
      resetBoardSession();
      clearActiveGameSnapshot();
      const nextTcId = timeControl ?? timeControlId;
      const tc = getTimeControl(nextTcId);

      setInitialFen(DEFAULT_POSITION);
      setGameMode('local-2p');
      setPlayerColor('w');
      setOrientation('w');
      setActiveTimeControlId(nextTcId);
      setClocksMs({ w: tc.initialMs, b: tc.initialMs });
      setMoves([]);
      setViewIndex(0);
      playChessSound('gameStart', soundEnabledRef.current);
    },
    [resetBoardSession, timeControlId]
  );

  const openAnalysis = useCallback(
    (
      initialMoves?: MoveRecord[],
      initialOrientation: PlayerColor = 'w',
      startFen: string = DEFAULT_POSITION
    ) => {
      resetBoardSession();
      let normalizedFen = DEFAULT_POSITION;
      try {
        normalizedFen = new Chess(startFen).fen();
      } catch {
        normalizedFen = DEFAULT_POSITION;
      }
      const nextMoves = initialMoves ? [...initialMoves] : [];
      setInitialFen(normalizedFen);
      setGameMode('analysis');
      setPlayerColor('w');
      setOrientation(initialOrientation);
      setActiveTimeControlId('unlimited');
      setClocksMs({ w: 0, b: 0 });
      setMoves(nextMoves);
      setViewIndex(nextMoves.length);
    },
    [resetBoardSession]
  );

  const importPosition = useCallback(
    (
      input: string,
      initialOrientation: PlayerColor = 'w'
    ): ParseImportedGameResult => {
      const parsed = parseImportedGame(input);
      if (parsed.ok) {
        openAnalysis(parsed.moves, initialOrientation, parsed.initialFen);
      }
      return parsed;
    },
    [openAnalysis]
  );

  const playFromPosition = useCallback(
    (fen: string, bot?: BotProfile): boolean => {
      try {
        const chess = new Chess(fen);
        if (chess.isGameOver()) return false;
        const normalized = chess.fen();
        const turnColor = chess.turn();
        const nextBot = bot ?? selectedBot;
        const tc = getTimeControl(timeControlId);

        resetBoardSession();
        clearActiveGameSnapshot();
        setInitialFen(normalized);
        setGameMode('bot');
        setPlayerColor(turnColor);
        setOrientation(turnColor);
        setActiveBot(nextBot);
        setActiveTimeControlId(timeControlId);
        setClocksMs({ w: tc.initialMs, b: tc.initialMs });
        setBotChatter({ bot: nextBot, event: 'opening', variant: 0, ply: 0 });
        setMoves([]);
        setViewIndex(0);
        playChessSound('gameStart', soundEnabledRef.current);
        return true;
      } catch {
        return false;
      }
    },
    [resetBoardSession, selectedBot, timeControlId]
  );

  const resignGame = useCallback(() => {
    if (liveStatus.status !== 'playing') return;
    if (gameMode !== 'bot' && gameMode !== 'local-2p' && gameMode !== 'lan') {
      return;
    }

    botRunIdRef.current++;
    engineRef.current?.stopBot();
    setBotThinking(false);
    setPendingPromotion(null);

    const winner: PlayerColor =
      gameMode === 'bot' || gameMode === 'lan'
        ? playerColor === 'w'
          ? 'b'
          : 'w'
        : liveStatus.turn === 'w'
          ? 'b'
          : 'w';

    setForcedOutcome({ status: 'resigned', winner });
  }, [liveStatus.status, liveStatus.turn, gameMode, playerColor]);

  const undoMove = useCallback(() => {
    if (!undoPlan.allowed) return;

    botRunIdRef.current++;
    engineRef.current?.stopBot();
    setBotThinking(false);
    setPendingPromotion(null);
    finishedSoundPlayedRef.current = false;

    if (forcedOutcome !== null) {
      if (forcedOutcome.status === 'timeout' && activeTimeControl.initialMs > 0) {
        const restoreMs = Math.max(15_000, activeTimeControl.incrementMs || 15_000);
        setClocksMs((prev) => ({
          w: prev.w <= 0 ? restoreMs : prev.w,
          b: prev.b <= 0 ? restoreMs : prev.b,
        }));
      }
      setForcedOutcome(null);
    }

    if (undoPlan.nextLength !== moves.length) {
      setMoves((prev) => prev.slice(0, undoPlan.nextLength));
      setViewIndex(undoPlan.nextLength);
    } else {
      setViewIndex(moves.length);
    }
  }, [
    undoPlan,
    moves.length,
    forcedOutcome,
    activeTimeControl.initialMs,
    activeTimeControl.incrementMs,
  ]);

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

  const saveExternalGameRecord = useCallback((record: SavedGameRecord) => {
    setSavedGames(saveGameRecord(record));
  }, []);

  const deleteSavedGame = useCallback((id: string) => {
    setSavedGames(deleteSavedGameRecord(id));
  }, []);

  const startLanGame = useCallback(
    (params: {
      playerColor: PlayerColor;
      timeControlId: TimeControlId;
      opponentName: string;
      initialFen?: string;
    }) => {
      resetBoardSession();
      clearActiveGameSnapshot();
      let normalizedFen = DEFAULT_POSITION;
      if (params.initialFen) {
        try {
          normalizedFen = new Chess(params.initialFen).fen();
        } catch {
          normalizedFen = DEFAULT_POSITION;
        }
      }
      const tc = getTimeControl(params.timeControlId);

      setInitialFen(normalizedFen);
      setGameMode('lan');
      setPlayerColor(params.playerColor);
      setOrientation(params.playerColor);
      setLanOpponentName(params.opponentName || 'Opponent');
      setActiveTimeControlId(params.timeControlId);
      setClocksMs({ w: tc.initialMs, b: tc.initialMs });
      setMoves([]);
      setViewIndex(0);
      playChessSound('gameStart', soundEnabledRef.current);
    },
    [resetBoardSession]
  );

  const applyRemoteMove = useCallback(
    (params: {
      from: Square;
      to: Square;
      promotion?: PromotionPiece;
      clocksMs?: { w: number; b: number };
    }): boolean => {
      const chess = new Chess(liveFen);
      try {
        const result = chess.move({
          from: params.from,
          to: params.to,
          promotion: params.promotion,
        });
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

        const nextStatus = analyzePositionStatus(chess);
        playChessSound(
          classifyMoveSound(record, nextStatus),
          soundEnabledRef.current
        );

        if (params.clocksMs) {
          setClocksMs(params.clocksMs);
        } else if (
          activeTimeControl.initialMs > 0 &&
          activeTimeControl.incrementMs > 0
        ) {
          setClocksMs((prev) => ({
            ...prev,
            [record.color]: prev[record.color] + activeTimeControl.incrementMs,
          }));
        }

        setMoves((prev) => {
          const next = [...prev, record];
          setViewIndex((prevView) =>
            prevView === prev.length ? next.length : prevView
          );
          return next;
        });
        return true;
      } catch {
        return false;
      }
    },
    [liveFen, moves.length, activeTimeControl.initialMs, activeTimeControl.incrementMs]
  );

  const applyRemoteOutcome = useCallback(
    (outcome: {
      status: 'resigned' | 'timeout' | 'draw_agreed';
      winner: PlayerColor | null;
    }) => {
      setPendingPromotion(null);
      setForcedOutcome(outcome);
    },
    []
  );

  const applyLanStateSync = useCallback(
    (sync: {
      movesUci: string[];
      clocksMs: { w: number; b: number };
      forcedOutcome: {
        status: 'resigned' | 'timeout' | 'draw_agreed';
        winner: PlayerColor | null;
      } | null;
      initialFen: string;
      playerColor: PlayerColor;
      timeControlId: TimeControlId;
      opponentName: string;
    }) => {
      resetBoardSession();
      clearActiveGameSnapshot();
      let normalizedFen = DEFAULT_POSITION;
      try {
        normalizedFen = new Chess(sync.initialFen).fen();
      } catch {
        normalizedFen = DEFAULT_POSITION;
      }
      const chess = new Chess(normalizedFen);
      const rebuiltMoves: MoveRecord[] = [];
      for (const uci of sync.movesUci) {
        if (uci.length < 4) break;
        const from = uci.slice(0, 2) as Square;
        const to = uci.slice(2, 4) as Square;
        const promotion = uci[4] as PromotionPiece | undefined;
        try {
          const res = chess.move({ from, to, promotion });
          if (!res) break;
          rebuiltMoves.push({
            ply: rebuiltMoves.length + 1,
            san: res.san,
            uci: `${res.from}${res.to}${res.promotion ?? ''}`,
            from: res.from,
            to: res.to,
            color: res.color,
            piece: res.piece,
            captured: res.captured,
            promotion: res.promotion as PromotionPiece | undefined,
            fenAfter: chess.fen(),
          });
        } catch {
          break;
        }
      }

      setInitialFen(normalizedFen);
      setGameMode('lan');
      setPlayerColor(sync.playerColor);
      setOrientation(sync.playerColor);
      setLanOpponentName(sync.opponentName || 'Opponent');
      setActiveTimeControlId(sync.timeControlId);
      setClocksMs(sync.clocksMs);
      setForcedOutcome(sync.forcedOutcome);
      setMoves(rebuiltMoves);
      setViewIndex(rebuiltMoves.length);
    },
    [resetBoardSession]
  );

  return {
    // Board & history state
    gameId: gameIdRef.current,
    hasRestoredGame,
    matchFinalized,
    canUndo,
    gameMode,
    initialFen,
    moves,
    viewIndex,
    isViewingHistory,
    displayFen,
    displayStatus,
    liveStatus,
    lastDisplayedMove,
    capturedSummary,
    opening,
    pgn,
    savedGames,
    botProgress,
    lanOpponentName,

    // Clock & audio state
    timeControlId,
    activeTimeControl,
    clocksMs,
    soundEnabled,

    // Player & bot state
    playerColor,
    orientation,
    sideChoice,
    activeBot,
    selectedBotId,
    whiteBotId,
    blackBotId,
    whiteBot,
    blackBot,
    selectedWhiteBot,
    selectedBlackBot,
    botBattlePaused,
    botBattleSpeed,
    botChatter,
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
    startBotVsBot,
    startLocalTwoPlayer,
    openAnalysis,
    importPosition,
    playFromPosition,
    resignGame,
    finalizeMatch,
    undoMove,
    toggleSound,
    setTimeControlId,
    setSelectedBotId,
    setWhiteBotId,
    setBlackBotId,
    swapBattleBots,
    toggleBotBattlePause,
    setBotBattleSpeed,
    cycleBotBattleSpeed,
    setCustomElo,
    setSideChoice,
    flipBoard,
    goToPly,
    stepBack,
    stepForward,
    goToStart,
    goToEnd,
    saveExternalGameRecord,
    deleteSavedGame,
    startLanGame,
    applyRemoteMove,
    applyRemoteOutcome,
    applyLanStateSync,
  };
}
