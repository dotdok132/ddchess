import { useMemo, useState } from 'react';
import { DEFAULT_POSITION } from 'chess.js';
import { BOT_ROSTER, type BotProfile } from '../engine/bots';
import { getBotPersonality } from '../engine/botPersonality';
import type { SavedGameRecord } from '../game/gameStorage';
import type { ChessPuzzle, PuzzleProgress } from '../game/puzzles';
import type { GameStatusInfo, MoveRecord, PlayerColor, SideChoice } from '../game/types';
import type { GameMode } from '../game/useChessGame';
import { BotAvatar } from './BotAvatar';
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
  onChangeSideChoice: (side: SideChoice) => void;
  onQuickPlayBot: (bot: BotProfile) => void;
  onResumeGame: () => void;
  onStartLocal2P: () => void;
  onOpenBots: () => void;
  onOpenBotArena: () => void;
  onOpenPuzzles: () => void;
  onOpenAnalysis: (moves?: MoveRecord[], orientation?: PlayerColor) => void;
}

const SIDE_OPTIONS: Array<{ value: SideChoice; label: string }> = [
  { value: 'w', label: 'Белые' },
  { value: 'random', label: 'Случ.' },
  { value: 'b', label: 'Чёрные' },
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
  totalPuzzles,
  savedGames = [],
  onChangeSideChoice,
  onQuickPlayBot,
  onResumeGame,
  onStartLocal2P,
  onOpenBots,
  onOpenBotArena,
  onOpenPuzzles,
  onOpenAnalysis,
}: HomeHubProps) {
  const initialSpotlightIdx = Math.max(
    0,
    BOT_ROSTER.findIndex((b) => b.id === selectedBot.id)
  );
  const [spotlightIndex, setSpotlightIndex] = useState<number>(
    initialSpotlightIdx
  );

  const spotlightBot = BOT_ROSTER[spotlightIndex % BOT_ROSTER.length];
  const latestSavedGame = savedGames[0] ?? null;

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
      ? `${whiteBot.name} vs ${blackBot.name}`
      : activeBot.name;

  const activeCardCaption = hasActiveGame
    ? activeStatus.status !== 'playing'
      ? `${activeTitlePrefix} · ${activeStatus.label}`
      : `${activeTitlePrefix} · ход ${Math.max(1, Math.ceil(activeMovesCount / 2))}`
    : `${selectedBot.name} (${selectedBot.elo})`;

  const spotlightTraits = getBotPersonality(spotlightBot.id).traits;

  return (
    <div className="hub-container">
      <header className="hub-topbar">
        <div className="hub-topbar-left">
          <h1 className="hub-title">Главная</h1>
        </div>
        <div className="hub-stats-row">
          <span className="hub-stat-item">
            Задачи: <strong>{puzzleProgress.solvedIds.length}</strong> /{' '}
            {totalPuzzles}
          </span>
          <span className="hub-stat-sep">·</span>
          <span className="hub-stat-item">
            Серия: <strong>{puzzleProgress.streak}</strong>
          </span>
        </div>
      </header>

      <section className="hub-hero-panel" aria-label="Быстрый старт">
        <div className="hub-actions-col">
          <div className="hub-quick-side">
            <div
              className="segmented-control"
              role="group"
              aria-label="Цвет фигур"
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
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="btn btn-primary btn-full hub-primary-cta"
              onClick={() => onQuickPlayBot(selectedBot)}
            >
              Играть с ботом
            </button>
          </div>

          <div className="hub-action-stack">
            {hasActiveGame && (
              <button
                type="button"
                className="hub-stack-btn is-resume"
                onClick={onResumeGame}
              >
                <span>Продолжить партию</span>
                <span className="hub-stack-meta">{activeTitlePrefix}</span>
              </button>
            )}
            <button
              type="button"
              className="hub-stack-btn"
              onClick={onOpenBots}
            >
              <span>Выбрать бота</span>
              <span className="hub-stack-meta">
                {selectedBot.name} · {selectedBot.elo}
              </span>
            </button>
            <button
              type="button"
              className="hub-stack-btn"
              onClick={onOpenBotArena}
            >
              <span>Битва ботов</span>
              <span className="hub-stack-meta">Бот vs Бот</span>
            </button>
            <button
              type="button"
              className="hub-stack-btn"
              onClick={onStartLocal2P}
            >
              <span>Вдвоём за доской</span>
              <span className="hub-stack-meta">Офлайн 1 на 1</span>
            </button>
            <button
              type="button"
              className="hub-stack-btn"
              onClick={() => onOpenAnalysis()}
            >
              <span>Анализ позиции</span>
              <span className="hub-stack-meta">Stockfish 19</span>
            </button>
          </div>
        </div>

        <article className="hub-mode-card">
          <MiniBoardPreview
            fen={hasActiveGame ? activeFen : DEFAULT_POSITION}
            orientation={activeBoardOrientation}
            className="hub-mini-board"
          />
          <div className="hub-mode-meta">
            <span className="hub-mode-kicker">
              {hasActiveGame ? 'Текущая партия' : 'Быстрая партия'}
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
            {hasActiveGame ? 'Продолжить' : 'Начать партию'}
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
              Задача · {dailyPuzzle.rating}
            </span>
            <span className="hub-mode-title">{dailyPuzzle.title}</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-full"
            onClick={onOpenPuzzles}
          >
            Решать задачи
          </button>
        </article>

        <article className="hub-mode-card">
          <MiniBoardPreview
            fen={latestSavedGame ? latestSavedGame.finalFen : SAMPLE_ANALYSIS_FEN}
            orientation={latestSavedGame?.playerColor ?? 'w'}
            className="hub-mini-board"
          />
          <div className="hub-mode-meta">
            <span className="hub-mode-kicker">Разбор</span>
            <span className="hub-mode-title">
              {latestSavedGame
                ? `против ${latestSavedGame.opponentName} (${latestSavedGame.result})`
                : 'Свободная доска анализа'}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-full"
            onClick={() =>
              latestSavedGame
                ? onOpenAnalysis(
                    latestSavedGame.moves,
                    latestSavedGame.playerColor
                  )
                : onOpenAnalysis()
            }
          >
            Разобрать партию
          </button>
        </article>
      </section>

      <section className="hub-lower-grid">
        <article className="panel hub-spotlight-panel">
          <header className="panel-header">
            <h2 className="panel-title">Соперник дня</h2>
            <div className="spotlight-nav">
              <button
                type="button"
                className="btn btn-icon"
                aria-label="Предыдущий бот"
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
                aria-label="Следующий бот"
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
                <span className="spotlight-name">{spotlightBot.name}</span>
                <span className="elo-numeral elo-numeral-sm">
                  {spotlightBot.elo}
                </span>
              </div>
              <p className="spotlight-bio">{spotlightBot.bio}</p>
              <div className="bot-trait-chips">
                {spotlightTraits.map((trait) => (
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
                  Сыграть
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onOpenBots}
                >
                  Все боты
                </button>
              </div>
            </div>
          </div>
        </article>

        <article className="panel hub-archive-panel">
          <header className="panel-header">
            <h2 className="panel-title">
              Твои партии {savedGames.length > 0 ? `(${savedGames.length})` : ''}
            </h2>
          </header>

          {savedGames.length === 0 ? (
            <p className="archive-empty">
              Завершённые партии сохраняются локально — здесь можно открыть любую
              из них для разбора со Stockfish.
            </p>
          ) : (
            <div className="saved-games-list">
              {savedGames.slice(0, 6).map((item) => (
                <div key={item.id} className="saved-game-row">
                  <div className="saved-game-info">
                    <span className="saved-game-opp">
                      {item.opponentName}
                      {item.opponentElo ? ` (${item.opponentElo})` : ''}
                    </span>
                    <span className="saved-game-sub">
                      {item.result} · {Math.ceil(item.moves.length / 2)} ход.
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    onClick={() => onOpenAnalysis(item.moves, item.playerColor)}
                  >
                    Разбор
                  </button>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
    </div>
  );
}
