import { useMemo, useState } from 'react';
import { DEFAULT_POSITION } from 'chess.js';
import { BOT_ROSTER, type BotProfile } from '../engine/bots';
import type { SavedGameRecord } from '../game/gameStorage';
import type { ChessPuzzle, PuzzleProgress } from '../game/puzzles';
import { TIME_CONTROLS, type TimeControlId } from '../game/timeControl';
import type { GameStatusInfo, MoveRecord, PlayerColor, SideChoice } from '../game/types';
import type { GameMode } from '../game/useChessGame';
import { useI18n } from '../i18n/I18nContext';
import {
  localizeBot,
  localizeGameStatus,
  localizePuzzle,
  type TranslationKey,
} from '../i18n/translations';
import { BotAvatar } from './BotAvatar';
import { LanguageSwitcher } from './LanguageSwitcher';
import { MiniBoardPreview } from './MiniBoardPreview';

interface HomeHubProps {
  gameMode: GameMode;
  selectedBot: BotProfile;
  sideChoice: SideChoice;
  hasActiveGame: boolean;
  activeBot: BotProfile;
  whiteBot: BotProfile;
  blackBot: BotProfile;
  activeFen: string;
  activeMovesCount: number;
  activePlayerColor: PlayerColor;
  activeStatus: GameStatusInfo;
  dailyPuzzle: ChessPuzzle;
  puzzleProgress: PuzzleProgress;
  totalPuzzles: number;
  savedGames: SavedGameRecord[];
  timeControlId: TimeControlId;
  soundEnabled: boolean;
  showEvalInGame: boolean;
  onChangeSideChoice: (side: SideChoice) => void;
  onChangeTimeControl: (tc: TimeControlId) => void;
  onToggleSound: () => void;
  onToggleShowEval: () => void;
  onQuickPlayBot: (bot: BotProfile) => void;
  onResumeGame: () => void;
  onStartLocal2P: () => void;
  onOpenLan: () => void;
  lanConnected?: boolean;
  onOpenBots: () => void;
  onOpenBotArena: () => void;
  onOpenPuzzles: () => void;
  onOpenChessComImport: () => void;
  onOpenSavedGame?: (record: SavedGameRecord) => void;
  onDeleteSavedGame?: (id: string) => void;
  onOpenAnalysis: (
    moves?: MoveRecord[],
    orientation?: PlayerColor,
    initialFen?: string
  ) => void;
  onOpenTheme: () => void;
}

const SIDE_OPTIONS: Array<{ value: SideChoice; labelKey: TranslationKey }> = [
  { value: 'w', labelKey: 'common.white' },
  { value: 'random', labelKey: 'common.random' },
  { value: 'b', labelKey: 'common.black' },
];

// Classic Sicilian sample position for analysis preview when archive is empty
const SAMPLE_ANALYSIS_FEN =
  'r1bqkb1r/pp1ppppp/2n2n2/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 4';

export function HomeHub({
  gameMode,
  selectedBot,
  sideChoice,
  hasActiveGame,
  activeBot,
  whiteBot,
  blackBot,
  activeFen,
  activeMovesCount,
  activePlayerColor,
  activeStatus,
  dailyPuzzle,
  puzzleProgress,
  totalPuzzles: _totalPuzzles,
  savedGames = [],
  timeControlId,
  soundEnabled,
  showEvalInGame,
  onChangeSideChoice,
  onChangeTimeControl,
  onToggleSound,
  onToggleShowEval,
  onQuickPlayBot,
  onResumeGame,
  onStartLocal2P,
  onOpenLan,
  lanConnected = false,
  onOpenBots,
  onOpenBotArena,
  onOpenPuzzles,
  onOpenChessComImport,
  onOpenSavedGame,
  onDeleteSavedGame,
  onOpenAnalysis,
  onOpenTheme,
}: HomeHubProps) {
  const { locale, t } = useI18n();
  const initialSpotlightIdx = Math.max(
    0,
    BOT_ROSTER.findIndex((b) => b.id === selectedBot.id)
  );
  const [spotlightIndex, setSpotlightIndex] = useState<number>(
    initialSpotlightIdx
  );

  const spotlightBot = BOT_ROSTER[spotlightIndex % BOT_ROSTER.length];
  const latestSavedGame = savedGames[0] ?? null;

  const selectedLoc = localizeBot(selectedBot, locale);
  const activeLoc = localizeBot(activeBot, locale);
  const whiteLoc = localizeBot(whiteBot, locale);
  const blackLoc = localizeBot(blackBot, locale);
  const spotlightLoc = localizeBot(spotlightBot, locale);
  const dailyPuzzleLoc = localizePuzzle(dailyPuzzle, locale);

  const puzzleOrientation: PlayerColor = useMemo(() => {
    const parts = dailyPuzzle.fen.split(' ');
    return parts[1] === 'b' ? 'b' : 'w';
  }, [dailyPuzzle.fen]);

  const activeBoardOrientation: PlayerColor = hasActiveGame
    ? gameMode === 'bot-vs-bot'
      ? 'w'
      : activePlayerColor
    : sideChoice === 'b'
      ? 'b'
      : 'w';

  const activeTitlePrefix =
    gameMode === 'bot-vs-bot'
      ? `${whiteLoc.name} vs ${blackLoc.name}`
      : activeLoc.name;

  const activeCardCaption = hasActiveGame
    ? activeStatus.status !== 'playing'
      ? `${activeTitlePrefix} · ${localizeGameStatus(activeStatus, locale)}`
      : `${activeTitlePrefix} · ${t('home.moveNumber', {
          n: Math.max(1, Math.ceil(activeMovesCount / 2)),
        })}`
    : `${selectedLoc.name} (${selectedBot.elo})`;

  return (
    <div className="hub-container">
      <header className="hub-topbar">
        <div className="hub-topbar-left">
          <h1 className="hub-title">{t('home.title')}</h1>
        </div>
        <div className="hub-topbar-right">
          <div className="hub-stats-row">
            <span className="hub-stat-item">
              {t('home.puzzlesLabel')}:{' '}
              <strong>
                {puzzleProgress.totalSolved > 0
                  ? puzzleProgress.totalSolved
                  : puzzleProgress.solvedIds.length}
              </strong>{' '}
              · {puzzleProgress.rating}
            </span>
            <span className="hub-stat-sep">·</span>
            <span className="hub-stat-item">
              {t('home.streakLabel')}: <strong>{puzzleProgress.streak}</strong>
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-xs"
            onClick={onToggleSound}
            title={soundEnabled ? t('common.soundOn') : t('common.soundOff')}
            aria-label={soundEnabled ? t('common.soundOn') : t('common.soundOff')}
            aria-pressed={soundEnabled}
          >
            {soundEnabled ? '🔊' : '🔇'}
          </button>
          <button
            type="button"
            className={`btn btn-secondary btn-xs ${
              showEvalInGame ? 'is-toggled' : ''
            }`}
            onClick={onToggleShowEval}
            title={showEvalInGame ? t('common.evalOn') : t('common.evalOff')}
            aria-pressed={showEvalInGame}
          >
            Eval
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-xs theme-trigger-btn"
            onClick={onOpenTheme}
            title={t('theme.dialogTitle')}
          >
            <span className="theme-btn-swatch" aria-hidden="true" />
            <span>{t('theme.btnLabel')}</span>
          </button>
          <LanguageSwitcher compact />
        </div>
      </header>

      <section className="hub-hero-panel" aria-label={t('home.quickStartAria')}>
        <div className="hub-actions-col">
          <div className="hub-quick-side">
            <div
              className="segmented-control"
              role="group"
              aria-label={t('home.sideAria')}
            >
              {SIDE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`segment-btn ${
                    sideChoice === opt.value ? 'is-selected' : ''
                  }`}
                  onClick={() => onChangeSideChoice(opt.value)}
                >
                  {t(opt.labelKey)}
                </button>
              ))}
            </div>

            <div
              className="time-control-row"
              role="group"
              aria-label={t('time.label')}
            >
              {TIME_CONTROLS.map((tc) => (
                <button
                  key={tc.id}
                  type="button"
                  className={`time-pill ${
                    timeControlId === tc.id ? 'is-selected' : ''
                  }`}
                  onClick={() => onChangeTimeControl(tc.id)}
                  title={
                    tc.id === 'unlimited' ? t('time.unlimited') : tc.label
                  }
                >
                  {tc.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="btn btn-primary btn-full hub-primary-cta"
              onClick={() => onQuickPlayBot(selectedBot)}
            >
              {t('home.playBot')}
            </button>
          </div>

          <div className="hub-action-stack">
            {hasActiveGame && (
              <button
                type="button"
                className="hub-stack-btn is-resume"
                onClick={onResumeGame}
              >
                <span>{t('home.resumeGame')}</span>
                <span className="hub-stack-meta">{activeTitlePrefix}</span>
              </button>
            )}
            <button
              type="button"
              className="hub-stack-btn"
              onClick={onOpenBots}
            >
              <span>{t('home.chooseBot')}</span>
              <span className="hub-stack-meta">
                {selectedLoc.name} · {selectedBot.elo}
              </span>
            </button>
            <button
              type="button"
              className="hub-stack-btn"
              onClick={onOpenBotArena}
            >
              <span>{t('home.botArena')}</span>
              <span className="hub-stack-meta">{t('home.botArenaMeta')}</span>
            </button>
            <button
              type="button"
              className="hub-stack-btn"
              onClick={onStartLocal2P}
            >
              <span>{t('home.local2p')}</span>
              <span className="hub-stack-meta">{t('home.local2pMeta')}</span>
            </button>
            <button
              type="button"
              className={`hub-stack-btn ${lanConnected ? 'is-resume' : ''}`}
              onClick={onOpenLan}
            >
              <span>{t('home.lanPlay')}</span>
              <span className="hub-stack-meta">
                {lanConnected ? t('lan.statusConnected') : t('home.lanPlayMeta')}
              </span>
            </button>
            <button
              type="button"
              className="hub-stack-btn"
              onClick={() => onOpenAnalysis()}
            >
              <span>{t('home.analysis')}</span>
              <span className="hub-stack-meta">Stockfish 19</span>
            </button>
            <button
              type="button"
              className="hub-stack-btn"
              onClick={onOpenChessComImport}
            >
              <span>{t('home.chessCom')}</span>
              <span className="hub-stack-meta">{t('home.chessComMeta')}</span>
            </button>
          </div>
        </div>

        <div className="hub-mode-cards-row">
          <article className="hub-mode-card">
          <MiniBoardPreview
            fen={hasActiveGame ? activeFen : DEFAULT_POSITION}
            orientation={activeBoardOrientation}
            className="hub-mini-board"
          />
          <div className="hub-mode-meta">
            <span className="hub-mode-kicker">
              {hasActiveGame ? t('home.currentGame') : t('home.quickGame')}
            </span>
            <span className="hub-mode-title">{activeCardCaption}</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-full"
            onClick={() =>
              hasActiveGame ? onResumeGame() : onQuickPlayBot(selectedBot)
            }
          >
            {hasActiveGame ? t('home.continue') : t('home.startGame')}
          </button>
        </article>

        <article className="hub-mode-card">
          <MiniBoardPreview
            fen={dailyPuzzle.fen}
            orientation={puzzleOrientation}
            className="hub-mini-board"
          />
          <div className="hub-mode-meta">
            <span className="hub-mode-kicker">
              {t('home.puzzleKicker', { rating: dailyPuzzle.rating })}
            </span>
            <span className="hub-mode-title">{dailyPuzzleLoc.title}</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-full"
            onClick={onOpenPuzzles}
          >
            {t('home.solvePuzzles')}
          </button>
        </article>

        <article className="hub-mode-card">
          <MiniBoardPreview
            fen={latestSavedGame ? latestSavedGame.finalFen : SAMPLE_ANALYSIS_FEN}
            orientation={latestSavedGame?.playerColor ?? 'w'}
            className="hub-mini-board"
          />
          <div className="hub-mode-meta">
            <span className="hub-mode-kicker">{t('home.reviewKicker')}</span>
            <span className="hub-mode-title">
              {latestSavedGame
                ? t('home.vsOpponentResult', {
                    name: latestSavedGame.opponentName,
                    result: latestSavedGame.result,
                  })
                : t('home.freeAnalysis')}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-full"
            onClick={() =>
              latestSavedGame
                ? onOpenSavedGame
                  ? onOpenSavedGame(latestSavedGame)
                  : onOpenAnalysis(
                      latestSavedGame.moves,
                      latestSavedGame.playerColor,
                      latestSavedGame.initialFen
                    )
                : onOpenAnalysis()
            }
          >
            {t('home.reviewGame')}
          </button>
        </article>
        </div>
      </section>

      <section className="hub-lower-grid">
        <article className="panel hub-spotlight-panel">
          <header className="panel-header">
            <h2 className="panel-title">{t('home.spotlightTitle')}</h2>
            <div className="spotlight-nav">
              <button
                type="button"
                className="btn btn-icon"
                aria-label={t('home.prevBot')}
                onClick={() =>
                  setSpotlightIndex(
                    (prev) => (prev - 1 + BOT_ROSTER.length) % BOT_ROSTER.length
                  )
                }
              >
                &lt;
              </button>
              <button
                type="button"
                className="btn btn-icon"
                aria-label={t('home.nextBot')}
                onClick={() =>
                  setSpotlightIndex((prev) => (prev + 1) % BOT_ROSTER.length)
                }
              >
                &gt;
              </button>
            </div>
          </header>

          <div className="spotlight-body">
            <div className="bot-spotlight-tile">
              <BotAvatar
                avatar={spotlightBot.avatar}
                className="spotlight-avatar"
              />
            </div>

            <div className="spotlight-info">
              <div className="spotlight-name-row">
                <span className="spotlight-name">{spotlightLoc.name}</span>
                <span className="elo-numeral elo-numeral-sm">
                  {spotlightBot.elo}
                </span>
              </div>
              <p className="spotlight-bio">{spotlightLoc.bio}</p>
              <div className="bot-trait-chips">
                {spotlightLoc.traits.map((trait) => (
                  <span key={trait} className="bot-trait-chip">
                    {trait}
                  </span>
                ))}
              </div>

              <div className="spotlight-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onQuickPlayBot(spotlightBot)}
                >
                  {t('home.play')}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onOpenBots}
                >
                  {t('home.allBots')}
                </button>
              </div>
            </div>
          </div>
        </article>

        <article className="panel hub-archive-panel">
          <header className="panel-header">
            <h2 className="panel-title">
              {t('home.yourGames')}{' '}
              {savedGames.length > 0 ? `(${savedGames.length})` : ''}
            </h2>
          </header>

          {savedGames.length === 0 ? (
            <p className="archive-empty">{t('home.archiveEmpty')}</p>
          ) : (
            <div className="saved-games-list">
              {savedGames.slice(0, 8).map((item) => (
                <div key={item.id} className="saved-game-row">
                  <div className="saved-game-info">
                    <span className="saved-game-opp">
                      {item.mode === 'chesscom' && (
                        <span className="saved-game-badge">Chess.com</span>
                      )}
                      {item.opponentName}
                      {item.opponentElo ? ` (${item.opponentElo})` : ''}
                    </span>
                    <span className="saved-game-sub">
                      {item.result} · {Math.ceil(item.moves.length / 2)}{' '}
                      {t('common.movesUnit')}
                      {item.openingName ? ` · ${item.openingName}` : ''}
                    </span>
                  </div>
                  <div className="saved-game-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      onClick={() =>
                        onOpenSavedGame
                          ? onOpenSavedGame(item)
                          : onOpenAnalysis(
                              item.moves,
                              item.playerColor,
                              item.initialFen
                            )
                      }
                    >
                      {t('home.reviewBtn')}
                    </button>
                    {onDeleteSavedGame && (
                      <button
                        type="button"
                        className="btn btn-icon saved-game-delete-btn"
                        aria-label={t('home.deleteGame')}
                        title={t('home.deleteGame')}
                        onClick={() => onDeleteSavedGame(item.id)}
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
    </div>
  );
}
