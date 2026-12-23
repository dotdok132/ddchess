import type { BotProfile } from '../engine/bots';
import type { BotBattleSpeed } from '../engine/botPersonality';
import type { GameMode } from '../game/useChessGame';
import { useI18n } from '../i18n/I18nContext';
import { localizeBot } from '../i18n/translations';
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
  canResign?: boolean;
  lanOpponentName?: string;
  lanConnected?: boolean;
  lanLatencyMs?: number | null;
  lanCanOfferDraw?: boolean;
  lanOutgoingDrawOffer?: boolean;
  lanOutgoingRematchOffer?: boolean;
  onOfferDraw?: () => void;
  onDisconnectLan?: () => void;
  onUndo: () => void;
  onResign?: () => void;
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
  canResign = false,
  lanOpponentName,
  lanConnected = false,
  lanLatencyMs = null,
  lanCanOfferDraw = false,
  lanOutgoingDrawOffer = false,
  lanOutgoingRematchOffer = false,
  onOfferDraw,
  onDisconnectLan,
  onUndo,
  onResign,
  onToggleBattlePause,
  onCycleBattleSpeed,
  onFlipBoard,
  onRematch,
  onChangeOpponent,
}: GameControlsProps) {
  const { locale, t } = useI18n();
  const activeLoc = localizeBot(activeBot, locale);
  const whiteLoc = localizeBot(whiteBot, locale);
  const blackLoc = localizeBot(blackBot, locale);

  return (
    <section className="panel controls-panel" aria-label={t('play.controlsAria')}>
      {gameMode === 'bot' && (
        <div className="opponent-card">
          <BotAvatar avatar={activeBot.avatar} className="opponent-avatar" />
          <div className="opponent-meta">
            <div className="opponent-name-row">
              <span className="opponent-name">{activeLoc.name}</span>
              <span className="elo-numeral elo-numeral-sm">
                {activeBot.elo}
              </span>
            </div>
            <p className="opponent-bio">{activeLoc.bio}</p>
            <div className="bot-trait-chips">
              {activeLoc.traits.map((trait) => (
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
                <span className="battle-versus-name">{whiteLoc.name}</span>
                <span className="battle-versus-sub">
                  {t('common.white')} · {whiteBot.elo}
                </span>
              </div>
            </div>
            <span className="battle-versus-vs">VS</span>
            <div className="battle-versus-side">
              <BotAvatar avatar={blackBot.avatar} className="banner-bot-avatar" />
              <div className="battle-versus-meta">
                <span className="battle-versus-name">{blackLoc.name}</span>
                <span className="battle-versus-sub">
                  {t('common.black')} · {blackBot.elo}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {gameMode === 'local-2p' && (
        <div className="mode-summary-block">
          <h2 className="panel-title">{t('play.twoPlayersTitle')}</h2>
          <p className="opponent-bio">{t('play.twoPlayersDesc')}</p>
        </div>
      )}

      {gameMode === 'lan' && (
        <div className="mode-summary-block">
          <div className="lan-summary-head">
            <h2 className="panel-title">{t('lan.modeTitle')}</h2>
            <span className="lan-summary-status">
              <span
                className={`lan-dot ${
                  lanConnected ? 'is-online' : 'is-offline'
                }`}
                aria-hidden="true"
              />
              {lanConnected
                ? lanLatencyMs !== null
                  ? t('lan.ping', { ms: lanLatencyMs })
                  : t('lan.statusConnected')
                : t('lan.statusDisconnected')}
            </span>
          </div>
          <p className="opponent-bio">
            {t('lan.modeDesc', { name: lanOpponentName || 'Opponent' })}
          </p>
        </div>
      )}

      {gameMode === 'analysis' && (
        <div className="mode-summary-block">
          <h2 className="panel-title">{t('play.analysisTitle')}</h2>
          <p className="opponent-bio">
            {bestLine.length > 0
              ? t('play.bestLinePrefix', { line: bestLine.slice(0, 5).join(' ') })
              : t('play.analysisDesc')}
          </p>
        </div>
      )}

      <div className="controls-actions">
        <div
          className={
            gameMode !== 'bot-vs-bot' && canResign && onResign
              ? 'controls-triple-row'
              : 'controls-secondary-row'
          }
        >
          {gameMode === 'bot-vs-bot' ? (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onToggleBattlePause}
              >
                {botBattlePaused ? t('common.resume') : t('common.pause')}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onCycleBattleSpeed}
              >
                {t('common.speed')}: {getSpeedLabel(botBattleSpeed)}
              </button>
            </>
          ) : gameMode === 'lan' ? (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onOfferDraw}
                disabled={!lanCanOfferDraw || lanOutgoingDrawOffer}
              >
                {lanOutgoingDrawOffer ? '…' : t('common.drawOffer')}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onFlipBoard}
              >
                {t('common.flip')}
              </button>
              {canResign && onResign && (
                <button
                  type="button"
                  className="btn btn-secondary btn-danger-ghost"
                  onClick={onResign}
                  title={t('common.resign')}
                >
                  {t('common.resign')}
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onUndo}
                disabled={!canUndo}
              >
                {t('common.undo')}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onFlipBoard}
              >
                {t('common.flip')}
              </button>
              {canResign && onResign && (
                <button
                  type="button"
                  className="btn btn-secondary btn-danger-ghost"
                  onClick={onResign}
                  title={t('common.resign')}
                >
                  {t('common.resign')}
                </button>
              )}
            </>
          )}
        </div>

        <div className="controls-secondary-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={onRematch}
            disabled={gameMode === 'lan' && (!lanConnected || lanOutgoingRematchOffer)}
          >
            {gameMode === 'analysis'
              ? t('common.clearBoard')
              : gameMode === 'lan' && lanOutgoingRematchOffer
                ? '…'
                : t('common.rematch')}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={
              gameMode === 'lan' && onDisconnectLan
                ? onDisconnectLan
                : onChangeOpponent
            }
          >
            {gameMode === 'lan'
              ? t('common.disconnect')
              : gameMode === 'bot-vs-bot'
                ? t('play.changeBattle')
                : gameMode === 'bot'
                  ? t('play.changeBot')
                  : t('play.chooseBot')}
          </button>
        </div>
      </div>
    </section>
  );
}
