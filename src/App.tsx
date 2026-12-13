import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Square } from 'chess.js';
import { BotAvatar } from './components/BotAvatar';
import { ChessBoard } from './components/ChessBoard';
import { EvalBar } from './components/EvalBar';
import { GameControls } from './components/GameControls';
import { GameReviewPanel } from './components/GameReviewPanel';
import { HomeHub } from './components/HomeHub';
import { HorizontalMoveTicker } from './components/HorizontalMoveTicker';
import { MainMenu, type BotsArenaMode } from './components/MainMenu';
import { MoveHistory } from './components/MoveHistory';
import { NavSidebar, type AppTab } from './components/NavSidebar';
import { PlayerBanner } from './components/PlayerBanner';
import { PromotionDialog } from './components/PromotionDialog';
import { PuzzleTrainer } from './components/PuzzleTrainer';
import { ThemePickerDialog } from './components/ThemePickerDialog';
import { formatEvalText } from './game/chessHelpers';
import {
  OFFLINE_PUZZLES,
  loadPuzzleProgress,
  type PuzzleProgress,
} from './game/puzzles';
import type { MoveRecord } from './game/types';
import { useChessGame } from './game/useChessGame';
import { useI18n } from './i18n/I18nContext';
import {
  localizeBot,
  localizeBotReaction,
  localizeClassification,
  localizeGameStatus,
} from './i18n/translations';
import { analyzeGameWithStockfish } from './review/gameReviewRunner';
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

export function App() {
  const { locale, t } = useI18n();
  const [activeTab, setActiveTab] = useState<AppTab>(() => getInitialTab());
  const [botsMenuMode, setBotsMenuMode] = useState<BotsArenaMode>('vs-bot');
  const [hasActiveGame, setHasActiveGame] = useState<boolean>(false);
  const [themeOpen, setThemeOpen] = useState<boolean>(false);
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

  const game = useChessGame({
    paused: activeTab !== 'play' && activeTab !== 'analysis',
  });

  const currentMovesSig = useMemo(
    () => game.moves.map((m) => m.uci).join(' '),
    [game.moves]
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

  const startReviewForMoves = useCallback(async (targetMoves: MoveRecord[]) => {
    if (targetMoves.length === 0) return;
    reviewAbortRef.current?.abort();
    const controller = new AbortController();
    reviewAbortRef.current = controller;

    const sig = targetMoves.map((m) => m.uci).join(' ');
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
        locale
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
  }, [locale, t]);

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
    };
  };

  const topColor = game.orientation === 'w' ? 'b' : 'w';
  const bottomColor = game.orientation;

  const isBoardView = activeTab === 'play' || activeTab === 'analysis';
  const controllableColor =
    game.gameMode === 'bot' ? game.playerColor : 'both';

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
    if (tab === 'analysis' && game.gameMode !== 'analysis') {
      if (hasActiveGame && game.moves.length > 0) {
        game.openAnalysis(game.moves, game.orientation);
      } else {
        game.openAnalysis([], 'w');
      }
    } else if (tab === 'play' && game.gameMode === 'analysis') {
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
    game.openAnalysis(movesCopy, orient);
    setActiveTab('analysis');
    void startReviewForMoves(movesCopy);
  };

  return (
    <div className="app-frame">
      <NavSidebar
        activeTab={activeTab}
        hasActiveGame={hasActiveGame}
        engineReady={game.engineReady}
        engineError={game.engineError}
        onSelectTab={handleSelectTab}
        onOpenTheme={() => setThemeOpen(true)}
      />

      <div className="app-main">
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
            onChangeSideChoice={game.setSideChoice}
            onQuickPlayBot={(bot) => {
              game.startNewGame({ bot, side: game.sideChoice });
              setHasActiveGame(true);
              setActiveTab('play');
            }}
            onResumeGame={() => {
              if (game.gameMode === 'analysis') {
                game.startNewGame({
                  bot: game.selectedBot,
                  side: game.sideChoice,
                });
              }
              setActiveTab('play');
            }}
            onStartLocal2P={() => {
              game.startLocalTwoPlayer();
              setHasActiveGame(true);
              setActiveTab('play');
            }}
            onOpenBots={() => {
              setBotsMenuMode('vs-bot');
              setActiveTab('bots');
            }}
            onOpenBotArena={() => {
              setBotsMenuMode('bot-vs-bot');
              setActiveTab('bots');
            }}
            onOpenPuzzles={() => setActiveTab('puzzles')}
            onOpenAnalysis={(movesToLoad, orient) => {
              game.openAnalysis(movesToLoad, orient);
              setActiveTab('analysis');
              if (movesToLoad && movesToLoad.length > 0) {
                void startReviewForMoves(movesToLoad);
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
            battleSpeed={game.botBattleSpeed}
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
            onProgressChange={setPuzzleProgress}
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
          const hasMobileCoachStrip =
            activeTab === 'analysis' &&
            (reviewStatus === 'running' ||
              reviewReport !== null ||
              game.moves.length > 0);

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
                              onClick={() => startReviewForMoves(game.moves)}
                            >
                              {t('play.startReviewShort')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-xs"
                              onClick={() =>
                                game.openAnalysis([], game.orientation)
                              }
                            >
                              {t('common.clearShort')}
                            </button>
                          </div>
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

                  <div className="board-stage">
                    <EvalBar
                      evalScore={game.evalScore}
                      orientation={game.orientation}
                    />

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
                      className={`unified-board-bar ${
                        game.gameMode === 'bot-vs-bot' ? 'is-battle' : ''
                      }`}
                      role="toolbar"
                      aria-label={t('play.boardNavAria')}
                    >
                      {game.gameMode === 'bot-vs-bot' ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-icon board-nav-btn"
                            onClick={game.toggleBotBattlePause}
                            aria-label={
                              game.botBattlePaused
                                ? t('common.resume')
                                : t('common.pause')
                            }
                            title={
                              game.botBattlePaused
                                ? t('common.resume')
                                : t('common.pause')
                            }
                          >
                            {game.botBattlePaused ? '▶' : '⏸'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-xs board-speed-btn"
                            onClick={game.cycleBotBattleSpeed}
                            aria-label={t('common.speed')}
                            title={t('common.speed')}
                          >
                            {game.botBattleSpeed === 'slow'
                              ? '0.5×'
                              : game.botBattleSpeed === 'fast'
                                ? '2×'
                                : '1×'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-icon board-nav-btn"
                            onClick={game.flipBoard}
                            aria-label={t('common.flipBoard')}
                            title={t('common.flipBoard')}
                          >
                            ⟳
                          </button>
                          <button
                            type="button"
                            className="btn btn-icon board-nav-step"
                            onClick={game.stepBack}
                            disabled={game.viewIndex === 0}
                            aria-label={t('history.stepBack')}
                            title={t('history.stepBackHint')}
                          >
                            &lt;
                          </button>
                          <button
                            type="button"
                            className="btn btn-icon board-nav-step"
                            onClick={game.stepForward}
                            disabled={game.viewIndex === game.moves.length}
                            aria-label={t('history.stepForward')}
                            title={t('history.stepForwardHint')}
                          >
                            &gt;
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-xs board-rematch-btn"
                            onClick={() => game.startBotVsBot()}
                          >
                            {t('common.rematch')}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn btn-icon board-nav-btn"
                            onClick={game.undoMove}
                            disabled={game.moves.length === 0}
                            aria-label={t('common.undo')}
                            title={t('common.undo')}
                          >
                            ↶
                          </button>
                          <button
                            type="button"
                            className="btn btn-icon board-nav-btn"
                            onClick={game.flipBoard}
                            aria-label={t('common.flipBoard')}
                            title={t('common.flipBoard')}
                          >
                            ⟳
                          </button>
                          <button
                            type="button"
                            className="btn btn-icon board-nav-step"
                            onClick={game.stepBack}
                            disabled={game.viewIndex === 0}
                            aria-label={t('history.stepBack')}
                            title={t('history.stepBackHint')}
                          >
                            &lt;
                          </button>
                          <button
                            type="button"
                            className="btn btn-icon board-nav-step"
                            onClick={game.stepForward}
                            disabled={game.viewIndex === game.moves.length}
                            aria-label={t('history.stepForward')}
                            title={t('history.stepForwardHint')}
                          >
                            &gt;
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-xs board-rematch-btn"
                            onClick={() =>
                              game.gameMode === 'local-2p'
                                ? game.startLocalTwoPlayer()
                                : game.startNewGame()
                            }
                          >
                            {t('common.rematch')}
                          </button>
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
                        className="btn btn-icon board-nav-btn"
                        onClick={game.goToStart}
                        disabled={game.viewIndex === 0}
                        aria-label={t('history.goStart')}
                        title={t('history.goStartHint')}
                      >
                        |&lt;
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon board-nav-step"
                        onClick={game.stepBack}
                        disabled={game.viewIndex === 0}
                        aria-label={t('history.stepBack')}
                        title={t('history.stepBackHint')}
                      >
                        &lt;
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon board-nav-step"
                        onClick={game.stepForward}
                        disabled={game.viewIndex === game.moves.length}
                        aria-label={t('history.stepForward')}
                        title={t('history.stepForwardHint')}
                      >
                        &gt;
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon board-nav-btn"
                        onClick={game.goToEnd}
                        disabled={game.viewIndex === game.moves.length}
                        aria-label={t('history.goEnd')}
                        title={t('history.goEndHint')}
                      >
                        &gt;|
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon board-nav-btn"
                        onClick={game.flipBoard}
                        aria-label={t('common.flipBoard')}
                        title={t('common.flipBoard')}
                      >
                        ⟳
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
                          onClick={() =>
                            game.gameMode === 'local-2p'
                              ? game.startLocalTwoPlayer()
                              : game.gameMode === 'bot-vs-bot'
                                ? game.startBotVsBot()
                                : game.gameMode === 'analysis'
                                  ? game.openAnalysis([], game.orientation)
                                  : game.startNewGame()
                          }
                        >
                          {activeTab === 'analysis'
                            ? t('common.clearShort')
                            : t('common.rematch')}
                        </button>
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

                      {analysisSideTab === 'review' ? (
                        <GameReviewPanel
                          status={reviewStatus}
                          progress={reviewProgress}
                          error={reviewError}
                          report={reviewReport}
                          bestLine={game.bestLine}
                          movesCount={game.moves.length}
                          viewIndex={game.viewIndex}
                          onStartReview={() => startReviewForMoves(game.moves)}
                          onCancelReview={cancelReview}
                          onSelectPly={game.goToPly}
                        />
                      ) : (
                        <>
                          <MoveHistory
                            moves={game.moves}
                            viewIndex={game.viewIndex}
                            pgn={game.pgn}
                            hidePlaybackBar={true}
                            moveBadges={reviewMoveBadges}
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
                              onClick={() =>
                                game.openAnalysis([], game.orientation)
                              }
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
                          canUndo={game.moves.length > 0}
                          onUndo={game.undoMove}
                          onToggleBattlePause={game.toggleBotBattlePause}
                          onCycleBattleSpeed={game.cycleBotBattleSpeed}
                          onFlipBoard={game.flipBoard}
                          onRematch={() =>
                            game.gameMode === 'local-2p'
                              ? game.startLocalTwoPlayer()
                              : game.gameMode === 'bot-vs-bot'
                                ? game.startBotVsBot()
                                : game.startNewGame()
                          }
                          onChangeOpponent={() => {
                            setBotsMenuMode(
                              game.gameMode === 'bot-vs-bot'
                                ? 'bot-vs-bot'
                                : 'vs-bot'
                            );
                            setActiveTab('bots');
                          }}
                          onOpenTheme={() => setThemeOpen(true)}
                        />
                      </div>

                      <MoveHistory
                        moves={game.moves}
                        viewIndex={game.viewIndex}
                        pgn={game.pgn}
                        hidePlaybackBar={true}
                        moveBadges={reviewMoveBadges}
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
                  onStartReview={() => startReviewForMoves(game.moves)}
                  onCancelReview={cancelReview}
                  onSelectPly={(ply) => {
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
    </div>
  );
}

export default App;
