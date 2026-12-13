import type { BotProfile } from '../engine/bots';
import type { GameMode } from '../game/useChessGame';
import { BotAvatar } from './BotAvatar';

interface GameControlsProps {
  gameMode: GameMode;
  activeBot: BotProfile;
  bestLine: string[];
  canUndo: boolean;
  onUndo: () => void;
  onFlipBoard: () => void;
  onRematch: () => void;
  onChangeOpponent: () => void;
}

export function GameControls({
  gameMode,
  activeBot,
  bestLine,
  canUndo,
  onUndo,
  onFlipBoard,
  onRematch,
  onChangeOpponent,
}: GameControlsProps) {
  return (
    <section className="panel controls-panel" aria-label="Управление партией">
      {gameMode === 'bot' && (
        <div className="opponent-card">
          <BotAvatar avatar={activeBot.avatar} className="opponent-avatar" />
          <div className="opponent-meta">
            <div className="opponent-name-row">
              <span className="opponent-name">{activeBot.name}</span>
              <span className="elo-numeral elo-numeral-sm">
                {activeBot.elo}
              </span>
            </div>
            <p className="opponent-bio">{activeBot.bio}</p>
          </div>
        </div>
      )}

      {gameMode === 'local-2p' && (
        <div className="mode-summary-block">
          <h2 className="panel-title">Вдвоём за доской</h2>
          <p className="opponent-bio">
            Передавайте ход на одном устройстве с полной проверкой правил.
          </p>
        </div>
      )}

      {gameMode === 'analysis' && (
        <div className="mode-summary-block">
          <h2 className="panel-title">Анализ позиции</h2>
          <p className="opponent-bio">
            {bestLine.length > 0
              ? `Лучшая линия: ${bestLine.slice(0, 5).join(' ')}`
              : 'Двигайте фигуры за обе стороны — Stockfish оценивает каждый ход.'}
          </p>
        </div>
      )}

      <div className="controls-actions">
        <div className="controls-secondary-row">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onUndo}
            disabled={!canUndo}
          >
            Отменить ход
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onFlipBoard}
          >
            Перевернуть
          </button>
        </div>

        <div className="controls-secondary-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={onRematch}
          >
            {gameMode === 'analysis' ? 'Очистить доску' : 'Реванш'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onChangeOpponent}
          >
            {gameMode === 'bot' ? 'Сменить бота' : 'Выбор бота'}
          </button>
        </div>
      </div>
    </section>
  );
}
