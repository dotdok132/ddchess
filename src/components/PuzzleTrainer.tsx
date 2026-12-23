import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { analyzePositionStatus, isPromotionMove } from '../game/chessHelpers';
import {
  fetchChessComDailyPuzzle,
  fetchChessComRandomPuzzle,
  fetchLichessDailyPuzzle,
  fetchLichessMixBatch,
} from '../game/puzzleApi';
import {
  OFFLINE_PUZZLES,
  PUZZLE_THEMES,
  filterPuzzles,
  loadOfflinePuzzlePack,
  pickNextAdaptivePuzzle,
  recordPuzzleAttempt,
  saveRushBest,
  saveSurvivalBest,
  type ChessPuzzle,
  type PuzzleProgress,
  type PuzzleRatingBandId,
  type PuzzleThemeId,
} from '../game/puzzles';
import { classifyMoveSound, playChessSound } from '../game/soundEffects';
import type {
  MoveRecord,
  PlayerColor,
  PromotionPiece,
  PromotionRequest,
} from '../game/types';
import { useI18n } from '../i18n/I18nContext';
import { localizePuzzle, localizePuzzleTheme } from '../i18n/translations';
import { ChessBoard } from './ChessBoard';
import { PromotionDialog } from './PromotionDialog';

type PuzzleMode = 'rated' | 'rush' | 'survival' | 'themes';

interface PuzzleTrainerProps {
  progress: PuzzleProgress;
  soundEnabled?: boolean;
  onProgressChange: (next: PuzzleProgress) => void;
  onAnalyzePosition?: (fen: string, orientation: PlayerColor) => void;
}

const RUSH_DURATION_SEC = 180;
const MAX_STRIKES = 3;
const CATALOG_PAGE_SIZE = 30;
const RATING_BANDS: PuzzleRatingBandId[] = [
  'all',
  '600-1100',
  '1100-1500',
  '1500-1900',
  '1900-2300',
  '2300+',
];

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function makeSetupLastMove(setupMove?: string): MoveRecord | null {
  if (!setupMove || setupMove.length < 4) return null;
  const from = setupMove.slice(0, 2) as Square;
  const to = setupMove.slice(2, 4) as Square;
  return {
    ply: 0,
    san: '',
    uci: setupMove,
    from,
    to,
    color: 'w',
    piece: 'p',
    fenAfter: '',
  };
}

export function PuzzleTrainer({
  progress,
  soundEnabled = true,
  onProgressChange,
  onAnalyzePosition,
}: PuzzleTrainerProps) {
  const { locale, t } = useI18n();

  const [packPuzzles, setPackPuzzles] = useState<ChessPuzzle[]>([]);
  const [packLoading, setPackLoading] = useState<boolean>(true);
  const [onlinePuzzles, setOnlinePuzzles] = useState<ChessPuzzle[]>([]);
  const [onlineLoading, setOnlineLoading] = useState<string | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  const [mode, setMode] = useState<PuzzleMode>('rated');
  const [themeFilter, setThemeFilter] = useState<'all' | PuzzleThemeId>('all');
  const [bandFilter, setBandFilter] = useState<PuzzleRatingBandId>('all');
  const [catalogOffset, setCatalogOffset] = useState<number>(0);

  const [activePuzzle, setActivePuzzle] = useState<ChessPuzzle>(
    () => OFFLINE_PUZZLES[0]
  );
  const [moves, setMoves] = useState<MoveRecord[]>([]);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [status, setStatus] = useState<'solving' | 'wrong' | 'solved' | 'shown'>(
    'solving'
  );
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [usedHintThisPuzzle, setUsedHintThisPuzzle] = useState<boolean>(false);
  const [failedThisPuzzle, setFailedThisPuzzle] = useState<boolean>(false);
  const [lastRatingDelta, setLastRatingDelta] = useState<number | null>(null);
  const [pendingPromotion, setPendingPromotion] =
    useState<PromotionRequest | null>(null);
  const [revealingSolution, setRevealingSolution] = useState<boolean>(false);

  // Rush / Survival state
  const [runActive, setRunActive] = useState<boolean>(false);
  const [runOver, setRunOver] = useState<boolean>(false);
  const [runScore, setRunScore] = useState<number>(0);
  const [runStrikes, setRunStrikes] = useState<number>(0);
  const [runTimeLeft, setRunTimeLeft] = useState<number>(RUSH_DURATION_SEC);

  const sessionSeenRef = useRef<Set<string>>(new Set([OFFLINE_PUZZLES[0].id]));
  const advanceTimerRef = useRef<number | null>(null);

  // Load 10,000-puzzle CC0 offline pack lazily on mount
  useEffect(() => {
    let active = true;
    loadOfflinePuzzlePack()
      .then((loaded) => {
        if (!active) return;
        setPackPuzzles(loaded);
        setPackLoading(false);
        if (loaded.length > 0 && sessionSeenRef.current.size <= 1) {
          const first = pickNextAdaptivePuzzle(
            loaded,
            progress.rating,
            new Set(progress.solvedIds),
            120
          );
          if (first) {
            sessionSeenRef.current = new Set([first.id]);
            setActivePuzzle(first);
          }
        }
      })
      .catch(() => {
        if (active) setPackLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const allPuzzles = useMemo<ChessPuzzle[]>(() => {
    return [...onlinePuzzles, ...OFFLINE_PUZZLES, ...packPuzzles];
  }, [onlinePuzzles, packPuzzles]);

  const filteredCatalog = useMemo(() => {
    return filterPuzzles(allPuzzles, {
      theme: themeFilter,
      ratingBand: bandFilter,
    });
  }, [allPuzzles, themeFilter, bandFilter]);

  const visibleCatalog = useMemo(
    () => filteredCatalog.slice(catalogOffset, catalogOffset + CATALOG_PAGE_SIZE),
    [filteredCatalog, catalogOffset]
  );

  const sideToMove: PlayerColor = useMemo(() => {
    const turn = activePuzzle.fen.split(' ')[1];
    return turn === 'b' ? 'b' : 'w';
  }, [activePuzzle.fen]);

  const currentFen =
    moves.length === 0 ? activePuzzle.fen : moves[moves.length - 1].fenAfter;

  const positionStatus = useMemo(
    () => analyzePositionStatus(currentFen),
    [currentFen]
  );

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearAdvanceTimer();
  }, [clearAdvanceTimer]);

  const loadPuzzle = useCallback(
    (puzzle: ChessPuzzle) => {
      clearAdvanceTimer();
      sessionSeenRef.current.add(puzzle.id);
      setActivePuzzle(puzzle);
      setMoves([]);
      setStepIdx(0);
      setStatus('solving');
      setHintLevel(0);
      setUsedHintThisPuzzle(false);
      setFailedThisPuzzle(false);
      setLastRatingDelta(null);
      setPendingPromotion(null);
      setRevealingSolution(false);
    },
    [clearAdvanceTimer]
  );

  const resetPuzzle = useCallback(() => {
    clearAdvanceTimer();
    setMoves([]);
    setStepIdx(0);
    setStatus('solving');
    setHintLevel(0);
    setPendingPromotion(null);
    setRevealingSolution(false);
  }, [clearAdvanceTimer]);

  const pickAndLoadNext = useCallback(
    (targetMode: PuzzleMode = mode, nextScoreOverride?: number) => {
      const pool =
        targetMode === 'themes' && filteredCatalog.length > 0
          ? filteredCatalog
          : allPuzzles;
      const targetRating =
        targetMode === 'rush' || targetMode === 'survival'
          ? Math.min(2700, 650 + (nextScoreOverride ?? runScore) * 60)
          : targetMode === 'rated'
            ? progress.rating
            : activePuzzle.rating;

      const next = pickNextAdaptivePuzzle(
        pool,
        targetRating,
        sessionSeenRef.current,
        targetMode === 'rated' ? 120 : 160
      );
      if (next) {
        loadPuzzle(next);
      } else if (pool.length > 0) {
        sessionSeenRef.current = new Set();
        loadPuzzle(pool[0]);
      }
    },
    [mode, filteredCatalog, allPuzzles, runScore, progress.rating, activePuzzle.rating, loadPuzzle]
  );

  const startRun = useCallback(
    (targetMode: 'rush' | 'survival') => {
      clearAdvanceTimer();
      sessionSeenRef.current = new Set();
      setMode(targetMode);
      setRunScore(0);
      setRunStrikes(0);
      setRunTimeLeft(RUSH_DURATION_SEC);
      setRunOver(false);
      setRunActive(true);
      pickAndLoadNext(targetMode, 0);
    },
    [clearAdvanceTimer, pickAndLoadNext]
  );

  const handleSelectMode = (nextMode: PuzzleMode) => {
    clearAdvanceTimer();
    setMode(nextMode);
    if (nextMode === 'rush' || nextMode === 'survival') {
      startRun(nextMode);
      return;
    }
    setRunActive(false);
    setRunOver(false);
    if (nextMode === 'rated') {
      pickAndLoadNext('rated');
    }
  };

  // Rush 3-minute countdown timer
  useEffect(() => {
    if (mode !== 'rush' || !runActive || runOver) return;
    const timer = window.setInterval(() => {
      setRunTimeLeft((prev) => {
        if (prev <= 1) {
          setRunActive(false);
          setRunOver(true);
          onProgressChange(saveRushBest(runScore));
          playChessSound('loss', soundEnabled);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode, runActive, runOver, runScore, soundEnabled, onProgressChange]);

  // Automatically play opponent reply (or full reveal animation)
  useEffect(() => {
    if (status !== 'solving' && !revealingSolution) return;
    if (stepIdx >= activePuzzle.solution.length) {
      if (revealingSolution) {
        setRevealingSolution(false);
        setStatus('shown');
      }
      return;
    }

    const shouldAutoStep = revealingSolution || stepIdx % 2 === 1;
    if (!shouldAutoStep) return;

    const uci = activePuzzle.solution[stepIdx];
    const delay = revealingSolution ? 520 : 280;
    const timer = window.setTimeout(() => {
      try {
        const chess = new Chess(currentFen);
        const from = uci.slice(0, 2) as Square;
        const to = uci.slice(2, 4) as Square;
        const promotion = uci[4] as PromotionPiece | undefined;
        const res = chess.move({ from, to, promotion });
        if (!res) {
          setRevealingSolution(false);
          return;
        }
        const record: MoveRecord = {
          ply: moves.length + 1,
          san: res.san,
          uci,
          from: res.from,
          to: res.to,
          color: res.color,
          piece: res.piece,
          captured: res.captured,
          promotion: res.promotion as PromotionPiece | undefined,
          fenAfter: chess.fen(),
        };
        playChessSound(
          classifyMoveSound(record, analyzePositionStatus(chess)),
          soundEnabled
        );
        setMoves((prev) => [...prev, record]);
        setStepIdx((s) => s + 1);
      } catch {
        setRevealingSolution(false);
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [
    status,
    revealingSolution,
    stepIdx,
    activePuzzle.solution,
    currentFen,
    moves.length,
    soundEnabled,
  ]);

  const finishPuzzleOutcome = useCallback(
    (solved: boolean) => {
      if (mode === 'rush' || mode === 'survival') {
        if (solved) {
          const nextScore = runScore + 1;
          setRunScore(nextScore);
          const { progress: nextProg } = recordPuzzleAttempt({
            puzzleId: activePuzzle.id,
            puzzleRating: activePuzzle.rating,
            solved: true,
            usedHint: false,
            rated: false,
          });
          const withBest =
            mode === 'rush'
              ? saveRushBest(nextScore)
              : saveSurvivalBest(nextScore);
          onProgressChange({
            ...nextProg,
            rushBest: withBest.rushBest,
            survivalBest: withBest.survivalBest,
          });
          advanceTimerRef.current = window.setTimeout(() => {
            pickAndLoadNext(mode, nextScore);
          }, 420);
        }
        return;
      }

      if (!failedThisPuzzle) {
        const { progress: nextProg, ratingDelta } = recordPuzzleAttempt({
          puzzleId: activePuzzle.id,
          puzzleRating: activePuzzle.rating,
          solved,
          usedHint: usedHintThisPuzzle,
          rated: mode === 'rated',
        });
        setLastRatingDelta(mode === 'rated' ? ratingDelta : null);
        onProgressChange(nextProg);
      }
    },
    [
      mode,
      runScore,
      activePuzzle.id,
      activePuzzle.rating,
      failedThisPuzzle,
      usedHintThisPuzzle,
      onProgressChange,
      pickAndLoadNext,
    ]
  );

  const commitPuzzleMove = useCallback(
    (from: Square, to: Square, promotion?: PromotionPiece): boolean => {
      if (
        status === 'solved' ||
        status === 'shown' ||
        revealingSolution ||
        runOver ||
        stepIdx % 2 === 1
      ) {
        return false;
      }

      const expectedUci = activePuzzle.solution[stepIdx];
      if (!expectedUci) return false;

      const chess = new Chess(currentFen);
      let result;
      try {
        result = chess.move({ from, to, promotion: promotion ?? undefined });
      } catch {
        return false;
      }
      if (!result) return false;

      const playedUci = `${result.from}${result.to}${result.promotion ?? ''}`;
      const isFinalStep = stepIdx + 1 >= activePuzzle.solution.length;

      // Allow any legal checkmate-in-1 when the expected move is also a mate
      let matchesSolution = playedUci === expectedUci;
      if (!matchesSolution && isFinalStep && chess.isCheckmate()) {
        try {
          const expectedCheck = new Chess(currentFen);
          const em = expectedCheck.move({
            from: expectedUci.slice(0, 2) as Square,
            to: expectedUci.slice(2, 4) as Square,
            promotion: expectedUci[4] as PromotionPiece | undefined,
          });
          if (em && expectedCheck.isCheckmate()) {
            matchesSolution = true;
          }
        } catch {
          // Ignore
        }
      }

      if (!matchesSolution) {
        playChessSound('illegal', soundEnabled);
        setStatus('wrong');

        if (mode === 'rush' || mode === 'survival') {
          const nextStrikes = runStrikes + 1;
          setRunStrikes(nextStrikes);
          if (nextStrikes >= MAX_STRIKES) {
            setRunActive(false);
            setRunOver(true);
            const saved =
              mode === 'rush'
                ? saveRushBest(runScore)
                : saveSurvivalBest(runScore);
            onProgressChange(saved);
          } else {
            advanceTimerRef.current = window.setTimeout(() => {
              pickAndLoadNext(mode, runScore);
            }, 520);
          }
        } else if (!failedThisPuzzle) {
          setFailedThisPuzzle(true);
          const { progress: nextProg, ratingDelta } = recordPuzzleAttempt({
            puzzleId: activePuzzle.id,
            puzzleRating: activePuzzle.rating,
            solved: false,
            usedHint: usedHintThisPuzzle,
            rated: mode === 'rated',
          });
          setLastRatingDelta(mode === 'rated' ? ratingDelta : null);
          onProgressChange(nextProg);
        }
        return false;
      }

      const record: MoveRecord = {
        ply: moves.length + 1,
        san: result.san,
        uci: playedUci,
        from: result.from,
        to: result.to,
        color: result.color,
        piece: result.piece,
        captured: result.captured,
        promotion: result.promotion as PromotionPiece | undefined,
        fenAfter: chess.fen(),
      };

      const nextStep = stepIdx + 1;
      setMoves((prev) => [...prev, record]);
      setStepIdx(nextStep);
      setHintLevel(0);
      setPendingPromotion(null);

      if (nextStep >= activePuzzle.solution.length) {
        playChessSound('win', soundEnabled);
        setStatus('solved');
        finishPuzzleOutcome(true);
      } else {
        playChessSound(
          classifyMoveSound(record, analyzePositionStatus(chess)),
          soundEnabled
        );
        setStatus('solving');
      }

      return true;
    },
    [
      status,
      revealingSolution,
      runOver,
      stepIdx,
      activePuzzle.solution,
      activePuzzle.id,
      activePuzzle.rating,
      currentFen,
      soundEnabled,
      mode,
      runStrikes,
      runScore,
      failedThisPuzzle,
      usedHintThisPuzzle,
      moves.length,
      onProgressChange,
      pickAndLoadNext,
      finishPuzzleOutcome,
    ]
  );

  const handlePuzzleMove = useCallback(
    (from: Square, to: Square): boolean => {
      if (
        status === 'solved' ||
        status === 'shown' ||
        revealingSolution ||
        runOver ||
        stepIdx % 2 === 1
      ) {
        return false;
      }

      if (isPromotionMove(currentFen, from, to)) {
        setPendingPromotion({ from, to, color: sideToMove });
        return false;
      }

      return commitPuzzleMove(from, to);
    },
    [
      status,
      revealingSolution,
      runOver,
      stepIdx,
      currentFen,
      sideToMove,
      commitPuzzleMove,
    ]
  );

  const showHint = useCallback(() => {
    const expected = activePuzzle.solution[stepIdx];
    if (!expected || status === 'solved' || status === 'shown') return;
    setUsedHintThisPuzzle(true);
    setHintLevel((prev) => (prev === 0 ? 1 : 2));
  }, [activePuzzle.solution, stepIdx, status]);

  const showSolution = useCallback(() => {
    if (status === 'solved' || revealingSolution) return;
    if (!failedThisPuzzle && mode === 'rated') {
      setFailedThisPuzzle(true);
      const { progress: nextProg, ratingDelta } = recordPuzzleAttempt({
        puzzleId: activePuzzle.id,
        puzzleRating: activePuzzle.rating,
        solved: false,
        usedHint: true,
        rated: true,
      });
      setLastRatingDelta(ratingDelta);
      onProgressChange(nextProg);
    }
    setHintLevel(0);
    setRevealingSolution(true);
  }, [
    status,
    revealingSolution,
    failedThisPuzzle,
    mode,
    activePuzzle.id,
    activePuzzle.rating,
    onProgressChange,
  ]);

  // Keyboard shortcuts inside Puzzle Trainer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
      if (document.querySelector('dialog[open]')) return;

      if (e.key === 'Enter' && (status === 'solved' || status === 'shown')) {
        e.preventDefault();
        pickAndLoadNext();
      } else if (e.key === 'h' || e.key === 'H') {
        if (mode !== 'rush' && mode !== 'survival') {
          e.preventDefault();
          showHint();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        if (mode !== 'rush' && mode !== 'survival') {
          e.preventDefault();
          resetPuzzle();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [status, mode, pickAndLoadNext, showHint, resetPuzzle]);

  const handleFetchOnline = async (
    kind: 'cc-daily' | 'cc-random' | 'li-daily' | 'li-batch'
  ) => {
    setOnlineLoading(kind);
    setOnlineError(null);
    try {
      if (kind === 'li-batch') {
        const batch = await fetchLichessMixBatch(10);
        if (batch.length === 0) throw new Error('empty');
        setOnlinePuzzles((prev) => {
          const map = new Map<string, ChessPuzzle>();
          for (const p of [...batch, ...prev]) map.set(p.id, p);
          return Array.from(map.values()).slice(0, 80);
        });
        loadPuzzle(batch[0]);
      } else {
        const p =
          kind === 'cc-daily'
            ? await fetchChessComDailyPuzzle()
            : kind === 'cc-random'
              ? await fetchChessComRandomPuzzle()
              : await fetchLichessDailyPuzzle();
        if (!p) throw new Error('empty');
        setOnlinePuzzles((prev) => [
          p,
          ...prev.filter((item) => item.id !== p.id),
        ]);
        loadPuzzle(p);
      }
    } catch {
      setOnlineError(t('puzzles.onlineError'));
    } finally {
      setOnlineLoading(null);
    }
  };

  const expectedNow = activePuzzle.solution[stepIdx];
  const hintSquare: Square | null =
    hintLevel >= 1 && expectedNow ? (expectedNow.slice(0, 2) as Square) : null;
  const bestMoveArrow =
    hintLevel >= 2 && expectedNow && expectedNow.length >= 4
      ? {
          from: expectedNow.slice(0, 2) as Square,
          to: expectedNow.slice(2, 4) as Square,
        }
      : null;

  const isSolvedEver = progress.solvedIds.includes(activePuzzle.id);
  const puzzleLoc = localizePuzzle(activePuzzle, locale);
  const isRunMode = mode === 'rush' || mode === 'survival';
  const showThemesNow =
    !isRunMode || status === 'solved' || status === 'shown';
  const lastMove =
    moves.length > 0
      ? moves[moves.length - 1]
      : makeSetupLastMove(activePuzzle.setupMove);

  return (
    <div className="puzzle-workspace">
      <div className="puzzle-board-col">
        <div className="puzzle-board-wrap">
          {isRunMode && (
            <div className="puzzle-rush-hud">
              <span className="puzzle-rush-score">
                {t('puzzles.runScore', { score: runScore })}
              </span>
              {mode === 'rush' && (
                <span
                  className={`puzzle-timer ${
                    runTimeLeft <= 20 ? 'is-low' : ''
                  }`}
                >
                  {formatTimer(runTimeLeft)}
                </span>
              )}
              <span
                className="puzzle-lives"
                aria-label={t('puzzles.livesLeft', {
                  count: MAX_STRIKES - runStrikes,
                })}
              >
                {Array.from({ length: MAX_STRIKES }).map((_, i) => (
                  <span
                    key={i}
                    className={`puzzle-heart ${
                      i < MAX_STRIKES - runStrikes ? 'is-alive' : 'is-lost'
                    }`}
                    aria-hidden="true"
                  >
                    ♥
                  </span>
                ))}
              </span>
            </div>
          )}

          <div className="puzzle-turn-bar">
            <span
              className={`color-swatch ${
                sideToMove === 'w' ? 'is-white' : 'is-black'
              }`}
              aria-hidden="true"
            />
            <span className="puzzle-turn-text">
              {status === 'solved'
                ? t('puzzles.solvedBanner')
                : status === 'shown'
                  ? t('puzzles.solutionShown')
                  : status === 'wrong'
                    ? t('puzzles.wrongBanner')
                    : sideToMove === 'w'
                      ? t('puzzles.whiteToMove')
                      : t('puzzles.blackToMove')}
            </span>
            {lastRatingDelta !== null && (
              <span
                className={`puzzle-rating-delta ${
                  lastRatingDelta >= 0 ? 'is-pos' : 'is-neg'
                }`}
              >
                {lastRatingDelta >= 0 ? `+${lastRatingDelta}` : lastRatingDelta}
              </span>
            )}
          </div>

          <ChessBoard
            fen={currentFen}
            viewIndex={moves.length}
            orientation={sideToMove}
            controllableColor={sideToMove}
            canInteract={
              status !== 'solved' &&
              status !== 'shown' &&
              !revealingSolution &&
              !runOver &&
              stepIdx % 2 === 0
            }
            isViewingHistory={false}
            lastMove={lastMove}
            kingSquareInCheck={positionStatus.kingSquareInCheck}
            hintSquare={hintSquare}
            bestMoveArrow={bestMoveArrow}
            onMove={handlePuzzleMove}
            onJumpToLive={() => {}}
          />
        </div>
      </div>

      <aside className="puzzle-sidebar">
        <div className="puzzle-mode-tabs" role="tablist">
          {(
            [
              ['rated', 'puzzles.modeRated'],
              ['rush', 'puzzles.modeRush'],
              ['survival', 'puzzles.modeSurvival'],
              ['themes', 'puzzles.modeThemes'],
            ] as const
          ).map(([id, key]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              className={`puzzle-mode-tab ${mode === id ? 'is-active' : ''}`}
              onClick={() => handleSelectMode(id)}
            >
              {t(key)}
            </button>
          ))}
        </div>

        <div className="puzzle-stats-strip">
          <div className="puzzle-stat-box">
            <span className="puzzle-stat-label">{t('puzzles.statRating')}</span>
            <strong className="puzzle-stat-value">{progress.rating}</strong>
          </div>
          <div className="puzzle-stat-box">
            <span className="puzzle-stat-label">{t('puzzles.statSolved')}</span>
            <strong className="puzzle-stat-value">{progress.totalSolved}</strong>
          </div>
          <div className="puzzle-stat-box">
            <span className="puzzle-stat-label">{t('puzzles.statStreak')}</span>
            <strong className="puzzle-stat-value">{progress.streak}</strong>
          </div>
          <div className="puzzle-stat-box">
            <span className="puzzle-stat-label">
              {mode === 'survival'
                ? t('puzzles.statSurvivalBest')
                : t('puzzles.statRushBest')}
            </span>
            <strong className="puzzle-stat-value">
              {mode === 'survival' ? progress.survivalBest : progress.rushBest}
            </strong>
          </div>
        </div>

        {runOver && isRunMode ? (
          <section className="panel puzzle-rush-over-card">
            <h2 className="panel-title">
              {mode === 'rush'
                ? t('puzzles.rushOverTitle')
                : t('puzzles.survivalOverTitle')}
            </h2>
            <p className="puzzle-rush-final">
              {t('puzzles.runFinalScore', { score: runScore })}
            </p>
            <p className="elo-tier-label">
              {t('puzzles.runBestScore', {
                best:
                  mode === 'rush' ? progress.rushBest : progress.survivalBest,
              })}
            </p>
            <button
              type="button"
              className="btn btn-primary btn-full"
              onClick={() => startRun(mode)}
            >
              {t('puzzles.playAgain')}
            </button>
          </section>
        ) : (
          <section className="panel">
            <header className="panel-header">
              <div className="puzzle-title-block">
                <h1 className="panel-title">
                  {isRunMode
                    ? t('puzzles.puzzleNum', { n: runScore + runStrikes + 1 })
                    : puzzleLoc.title}
                </h1>
                <p className="elo-tier-label">
                  {t('puzzles.ratingLine', { rating: activePuzzle.rating })}
                  {isSolvedEver ? t('puzzles.solvedBadge') : ''}
                  {' · '}
                  {packLoading
                    ? t('puzzles.packLoading')
                    : t('puzzles.poolCount', {
                        count: allPuzzles.length.toLocaleString(
                          locale === 'tok' ? 'en' : locale
                        ),
                      })}
                </p>
              </div>
              <span className="elo-numeral elo-numeral-sm">
                {activePuzzle.rating}
              </span>
            </header>

            {!isRunMode && (
              <p className="opponent-bio">{puzzleLoc.description}</p>
            )}

            {showThemesNow &&
              activePuzzle.themes &&
              activePuzzle.themes.length > 0 && (
                <div className="puzzle-theme-chips">
                  {activePuzzle.themes.slice(0, 4).map((th) => (
                    <span key={th} className="puzzle-theme-chip">
                      {localizePuzzleTheme(th, locale)}
                    </span>
                  ))}
                </div>
              )}

            {!isRunMode && (
              <>
                <div className="controls-triple-row">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={showHint}
                    disabled={status === 'solved' || status === 'shown'}
                  >
                    {hintLevel === 1 ? t('puzzles.hintArrow') : t('puzzles.hint')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={showSolution}
                    disabled={
                      status === 'solved' ||
                      status === 'shown' ||
                      revealingSolution
                    }
                  >
                    {t('puzzles.showSolution')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={resetPuzzle}
                  >
                    {t('puzzles.reset')}
                  </button>
                </div>

                <div className="controls-secondary-row">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => pickAndLoadNext()}
                  >
                    {t('puzzles.next')}
                  </button>
                  {onAnalyzePosition && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() =>
                        onAnalyzePosition(activePuzzle.fen, sideToMove)
                      }
                    >
                      {t('puzzles.analyzeBtn')}
                    </button>
                  )}
                </div>
              </>
            )}

            {activePuzzle.sourceUrl &&
              (status === 'solved' || status === 'shown' || !isRunMode) && (
                <a
                  href={activePuzzle.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="review-source-link puzzle-source-link"
                >
                  {activePuzzle.source === 'chesscom'
                    ? t('puzzles.openChessCom')
                    : t('puzzles.openLichess')}
                </a>
              )}
          </section>
        )}

        {mode === 'themes' && (
          <>
            <section className="panel">
              <header className="panel-header">
                <h2 className="panel-title">{t('puzzles.onlineTitle')}</h2>
              </header>
              <div className="puzzle-online-grid">
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  disabled={onlineLoading !== null}
                  onClick={() => void handleFetchOnline('li-batch')}
                >
                  {onlineLoading === 'li-batch'
                    ? '…'
                    : t('puzzles.fetchLichessMix')}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  disabled={onlineLoading !== null}
                  onClick={() => void handleFetchOnline('cc-random')}
                >
                  {onlineLoading === 'cc-random'
                    ? '…'
                    : t('puzzles.fetchChessComRandom')}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  disabled={onlineLoading !== null}
                  onClick={() => void handleFetchOnline('li-daily')}
                >
                  {onlineLoading === 'li-daily'
                    ? '…'
                    : t('puzzles.fetchLichessDaily')}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  disabled={onlineLoading !== null}
                  onClick={() => void handleFetchOnline('cc-daily')}
                >
                  {onlineLoading === 'cc-daily'
                    ? '…'
                    : t('puzzles.fetchChessComDaily')}
                </button>
              </div>
              {onlineError && (
                <p className="import-error" role="alert">
                  {onlineError}
                </p>
              )}
            </section>

            <section className="panel">
              <header className="panel-header">
                <h2 className="panel-title">{t('puzzles.filtersTitle')}</h2>
                <span className="ply-counter">
                  {filteredCatalog.length.toLocaleString(
                    locale === 'tok' ? 'en' : locale
                  )}
                </span>
              </header>

              <div className="puzzle-filter-pills">
                {RATING_BANDS.map((band) => (
                  <button
                    key={band}
                    type="button"
                    className={`chesscom-filter-pill ${
                      bandFilter === band ? 'is-selected' : ''
                    }`}
                    onClick={() => {
                      setBandFilter(band);
                      setCatalogOffset(0);
                    }}
                  >
                    {band === 'all' ? t('import.filterAll') : band}
                  </button>
                ))}
              </div>

              <div className="puzzle-filter-pills puzzle-themes-scroll">
                <button
                  type="button"
                  className={`chesscom-filter-pill ${
                    themeFilter === 'all' ? 'is-selected' : ''
                  }`}
                  onClick={() => {
                    setThemeFilter('all');
                    setCatalogOffset(0);
                  }}
                >
                  {t('import.filterAll')}
                </button>
                {PUZZLE_THEMES.map((th) => (
                  <button
                    key={th}
                    type="button"
                    className={`chesscom-filter-pill ${
                      themeFilter === th ? 'is-selected' : ''
                    }`}
                    onClick={() => {
                      setThemeFilter(th);
                      setCatalogOffset(0);
                    }}
                  >
                    {localizePuzzleTheme(th, locale)}
                  </button>
                ))}
              </div>

              <div className="puzzle-list">
                {visibleCatalog.map((item) => {
                  const solved = progress.solvedIds.includes(item.id);
                  const itemLoc = localizePuzzle(item, locale);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`puzzle-list-row ${
                        item.id === activePuzzle.id ? 'is-selected' : ''
                      }`}
                      onClick={() => loadPuzzle(item)}
                    >
                      <span className="puzzle-list-title">
                        {solved ? '✓ ' : ''}
                        {item.source === 'chesscom'
                          ? 'CC · '
                          : item.source === 'lichess'
                            ? 'LI · '
                            : ''}
                        {itemLoc.title}
                      </span>
                      <span className="bot-row-elo">{item.rating}</span>
                    </button>
                  );
                })}
              </div>

              {filteredCatalog.length > CATALOG_PAGE_SIZE && (
                <div className="controls-secondary-row">
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    disabled={catalogOffset === 0}
                    onClick={() =>
                      setCatalogOffset((o) =>
                        Math.max(0, o - CATALOG_PAGE_SIZE)
                      )
                    }
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    disabled={
                      catalogOffset + CATALOG_PAGE_SIZE >= filteredCatalog.length
                    }
                    onClick={() =>
                      setCatalogOffset((o) => o + CATALOG_PAGE_SIZE)
                    }
                  >
                    →
                  </button>
                </div>
              )}
            </section>
          </>
        )}
      </aside>

      <PromotionDialog
        request={pendingPromotion}
        onSelect={(piece) => {
          if (!pendingPromotion) return;
          commitPuzzleMove(pendingPromotion.from, pendingPromotion.to, piece);
        }}
        onCancel={() => setPendingPromotion(null)}
      />
    </div>
  );
}
