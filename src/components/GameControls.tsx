import type { BotProfile } from '../engine/bots';
import {
  getBotPersonality,
  type BotBattleSpeed,
} from '../engine/botPersonality';
import type { GameMode } from '../game/useChessGame';
import { BotAvatar } from './BotAvatar';

interface GameControlsProps {
  gameMode: GameMode;
  activeBot: BotProfile;
  whiteBot: BotProfile;
  blackBot: BotProfile;
  botBattlePaused: boolean;
  botBattleSpeed: BotBattleSpeed;
  bestLine: string[];
  canUndo: boolean;
  onUndo: () => void;
  onToggleBattlePause: () => void;
  onCycleBattleSpeed: () => void;
  onFlipBoard: () => void;
  onRematch: () => void;
  onChangeOpponent: () => void;
}

function getSpeedLabel(speed: BotBattleSpeed): string {
  if (speed === 'slow') return '0.5×';
  if (speed === 'fast') return '2×';
  return '1×';
}

export function GameControls({
  gameMode,
  activeBot,
  whiteBot,
  blackBot,
  botBattlePaused,
  botBattleSpeed,
  bestLine,
  canUndo,
  onUndo,
  onToggleBattlePause,
  onCycleBattleSpeed,
  onFlipBoard,
  onRematch,
  onChangeOpponent,
}: GameControlsProps) {
  const activeTraits = getBotPersonality(activeBot.id).traits;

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
            <div className="bot-trait-chips">
              {activeTraits.map((trait) => (
                <span key={trait} className="bot-trait-chip">
                  {trait}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {gameMode === 'bot-vs-bot' && (
        <div className="battle-controls-card">
          <div className="battle-versus-row">
            <div className="battle-versus-side">
              <BotAvatar avatar={whiteBot.avatar} className="banner-bot-avatar" />
              <div className="battle-versus-meta">
                <span className="battle-versus-name">{whiteBot.name}</span>
                <span className="battle-versus-sub">
                  Белые · {whiteBot.elo}
                </span>
              </div>
            </div>
            <span className="battle-versus-vs">VS</span>
            <div className="battle-versus-side">
              <BotAvatar avatar={blackBot.avatar} className="banner-bot-avatar" />
              <div className="battle-versus-meta">
                <span className="battle-versus-name">{blackBot.name}</span>
                <span className="battle-versus-sub">
                  Чёрные · {blackBot.elo}
                </span>
              </div>
            </div>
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
          {gameMode === 'bot-vs-bot' ? (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onToggleBattlePause}
              >
                {botBattlePaused ? 'Продолжить' : 'Пауза'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onCycleBattleSpeed}
              >
                Темп: {getSpeedLabel(botBattleSpeed)}
              </button>
            </>
          ) : (
            <>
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
            </>
          )}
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
            {gameMode === 'bot-vs-bot'
              ? 'Настроить битву'
              : gameMode === 'bot'
                ? 'Сменить бота'
                : 'Выбор бота'}
          </button>
        </div>
      </div>
    </section>
  );
}
