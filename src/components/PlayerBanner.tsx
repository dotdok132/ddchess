import type { BotAvatarId } from '../engine/bots';
import { formatClockMs } from '../game/timeControl';
import type { PieceType, PlayerColor } from '../game/types';
import { useI18n } from '../i18n/I18nContext';
import { BotAvatar } from './BotAvatar';
import { PieceIcon } from './ChessPieces';

interface PlayerBannerProps {
  name: string;
  color: PlayerColor;
  isBot: boolean;
  avatar?: BotAvatarId;
  elo?: number;
  isTurn: boolean;
  isThinking?: boolean;
  capturedPieces: PieceType[];
  materialAdvantage: number;
  clockMs?: number | null;
  clockActive?: boolean;
}

export function PlayerBanner({
  name,
  color,
  isBot,
  avatar,
  elo,
  isTurn,
  isThinking = false,
  capturedPieces,
  materialAdvantage,
  clockMs = null,
  clockActive = false,
}: PlayerBannerProps) {
  const { t } = useI18n();
  const capturedColor: PlayerColor = color === 'w' ? 'b' : 'w';

  return (
    <div className={`player-banner ${isTurn ? 'is-turn' : ''}`}>
      <div className="player-identity">
        {isBot && avatar ? (
          <BotAvatar avatar={avatar} className="banner-bot-avatar" />
        ) : (
          <span
            className={`color-swatch ${color === 'w' ? 'is-white' : 'is-black'}`}
            aria-hidden="true"
          />
        )}
        <div className="player-meta">
          <div className="player-name-row">
            <span className="player-name">{name}</span>
            {elo !== undefined && (
              <span className="elo-inline">({elo})</span>
            )}
            {isThinking && (
              <span className="thinking-note" aria-live="polite">
                {t('common.thinking')}
              </span>
            )}
          </div>
          {(capturedPieces.length > 0 || materialAdvantage > 0) && (
            <div className="captured-row">
              {capturedPieces.map((piece, idx) => (
                <PieceIcon
                  key={`${piece}-${idx}`}
                  color={capturedColor}
                  type={piece}
                  className="captured-piece-svg"
                />
              ))}
              {materialAdvantage > 0 && (
                <span className="material-diff">+{materialAdvantage}</span>
              )}
            </div>
          )}
        </div>
      </div>
      {clockMs !== null && clockMs !== undefined ? (
        <span
          className={[
            'player-clock',
            clockActive ? 'is-active' : '',
            clockMs > 0 && clockMs <= 20_000 ? 'is-low' : '',
            clockMs <= 0 ? 'is-flagged' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-live="off"
        >
          {formatClockMs(clockMs)}
        </span>
      ) : (
        <span
          className={`turn-dot ${isTurn ? 'active' : ''}`}
          aria-label={isTurn ? t('common.turn') : undefined}
        />
      )}
    </div>
  );
}
