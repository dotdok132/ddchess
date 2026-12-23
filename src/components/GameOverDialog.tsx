import { useEffect, useRef } from 'react';
import type { BotAvatarId } from '../engine/bots';
import type { GameStatusInfo, PlayerColor } from '../game/types';
import type { GameMode } from '../game/useChessGame';
import { useI18n } from '../i18n/I18nContext';
import type { TranslationKey } from '../i18n/translations';
import { BotAvatar } from './BotAvatar';

export interface GameOverPlayerInfo {
  name: string;
  avatar?: BotAvatarId;
  elo?: number;
  isBot: boolean;
}

interface GameOverDialogProps {
  open: boolean;
  gameMode: GameMode;
  liveStatus: GameStatusInfo;
  playerColor: PlayerColor;
  whitePlayer: GameOverPlayerInfo;
  blackPlayer: GameOverPlayerInfo;
  movesCount: number;
  canUndo: boolean;
  matchFinalized: boolean;
  lanRematchDisabled?: boolean;
  lanOutgoingRematchOffer?: boolean;
  onUndo: () => void;
  onFinalize: () => void;
  onGameReview: () => void;
  onRematch: () => void;
  onClose: () => void;
}

function getReasonKey(status: GameStatusInfo['status']): TranslationKey {
  switch (status) {
    case 'checkmate':
      return 'gameover.reasonCheckmate';
    case 'stalemate':
      return 'gameover.reasonStalemate';
    case 'resigned':
      return 'gameover.reasonResigned';
    case 'timeout':
      return 'gameover.reasonTimeout';
    case 'draw_repetition':
      return 'gameover.reasonRepetition';
    case 'draw_fifty':
      return 'gameover.reasonFifty';
    case 'draw_insufficient':
      return 'gameover.reasonInsufficient';
    default:
      return 'gameover.reasonDraw';
  }
}

function OutcomeIcon({ tone }: { tone: 'win' | 'loss' | 'draw' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="gameover-hero-icon"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {tone === 'win' && (
        <>
          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
          <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
          <path d="M4 22h16" />
          <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
          <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
          <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
        </>
      )}
      {tone === 'draw' && (
        <>
          <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
          <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
          <path d="M7 21h10" />
          <path d="M12 3v18" />
          <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
        </>
      )}
      {tone === 'loss' && (
        <>
          <path d="M5 21V4" />
          <path d="M5 4h11l-2 4 2 4H5" />
        </>
      )}
    </svg>
  );
}

export function GameOverDialog({
  open,
  gameMode,
  liveStatus,
  playerColor,
  whitePlayer,
  blackPlayer,
  movesCount,
  canUndo,
  matchFinalized,
  lanRematchDisabled = false,
  lanOutgoingRematchOffer = false,
  onUndo,
  onFinalize,
  onGameReview,
  onRematch,
  onClose,
}: GameOverDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const { t } = useI18n();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const isDraw = liveStatus.winner === null;
  const isPersonalMode = gameMode === 'bot' || gameMode === 'lan';
  const tone: 'win' | 'loss' | 'draw' = isDraw
    ? 'draw'
    : isPersonalMode
      ? liveStatus.winner === playerColor
        ? 'win'
        : 'loss'
      : 'win';

  const titleKey: TranslationKey = isDraw
    ? 'gameover.draw'
    : isPersonalMode
      ? liveStatus.winner === playerColor
        ? 'gameover.youWon'
        : 'gameover.youLost'
      : liveStatus.winner === 'w'
        ? 'gameover.whiteWon'
        : 'gameover.blackWon';

  const scoreText =
    liveStatus.winner === 'w'
      ? '1 – 0'
      : liveStatus.winner === 'b'
        ? '0 – 1'
        : '½ – ½';

  const fullMoves = Math.ceil(movesCount / 2);
  const showUndoFinalize = canUndo && !matchFinalized;

  return (
    <dialog
      ref={dialogRef}
      className={`gameover-dialog is-${tone}`}
      aria-labelledby="gameover-title"
      closedby="any"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={onClose}
    >
      <header className={`gameover-hero is-${tone}`}>
        <button
          type="button"
          className="gameover-close-btn"
          aria-label={t('common.close')}
          onClick={onClose}
        >
          ×
        </button>
        <div className="gameover-hero-badge">
          <OutcomeIcon tone={tone} />
        </div>
        <h1 id="gameover-title" className="gameover-title">
          {t(titleKey)}
        </h1>
        <p className="gameover-reason">{t(getReasonKey(liveStatus.status))}</p>
      </header>

      <div className="gameover-body">
        <div className="gameover-matchup">
          <div
            className={`gameover-player ${
              liveStatus.winner === 'w' ? 'is-winner' : ''
            }`}
          >
            {whitePlayer.isBot && whitePlayer.avatar ? (
              <BotAvatar
                avatar={whitePlayer.avatar}
                className="gameover-avatar"
              />
            ) : (
              <span
                className="gameover-swatch is-white"
                aria-hidden="true"
              />
            )}
            <span className="gameover-player-name">{whitePlayer.name}</span>
            {whitePlayer.elo !== undefined && (
              <span className="gameover-player-elo">{whitePlayer.elo}</span>
            )}
          </div>

          <div className="gameover-score-block">
            <span className="gameover-score">{scoreText}</span>
            <span className="gameover-moves">
              {fullMoves} {t('common.movesUnit')}
            </span>
          </div>

          <div
            className={`gameover-player ${
              liveStatus.winner === 'b' ? 'is-winner' : ''
            }`}
          >
            {blackPlayer.isBot && blackPlayer.avatar ? (
              <BotAvatar
                avatar={blackPlayer.avatar}
                className="gameover-avatar"
              />
            ) : (
              <span
                className="gameover-swatch is-black"
                aria-hidden="true"
              />
            )}
            <span className="gameover-player-name">{blackPlayer.name}</span>
            {blackPlayer.elo !== undefined && (
              <span className="gameover-player-elo">{blackPlayer.elo}</span>
            )}
          </div>
        </div>

        {showUndoFinalize ? (
          <div className="gameover-actions">
            <p className="gameover-hint">{t('gameover.tryVariationsHint')}</p>
            <button
              type="button"
              className="btn btn-primary btn-full gameover-primary-btn"
              onClick={onFinalize}
              autoFocus
            >
              {t('gameover.finishMatch')}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-full"
              onClick={onUndo}
            >
              {t('gameover.undoMove')}
            </button>
            <div className="gameover-secondary-row">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={movesCount === 0}
                onClick={onGameReview}
              >
                {t('play.gameReview')}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onRematch}
              >
                {t('common.rematch')}
              </button>
            </div>
          </div>
        ) : (
          <div className="gameover-actions">
            {movesCount > 0 && (
              <button
                type="button"
                className="btn btn-primary btn-full gameover-primary-btn"
                onClick={onGameReview}
                autoFocus
              >
                {t('play.gameReview')}
              </button>
            )}
            <div className="gameover-secondary-row">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={lanRematchDisabled || lanOutgoingRematchOffer}
                onClick={onRematch}
              >
                {lanOutgoingRematchOffer ? '…' : t('common.rematch')}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
              >
                {t('gameover.viewBoard')}
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
