import { useEffect, useRef } from 'react';
import type { GameMode } from '../game/useChessGame';
import { useI18n } from '../i18n/I18nContext';
import { useTheme } from '../theme/ThemeContext';
import { BOARD_SCALES, UI_SCALES } from '../theme/themes';

interface BoardOptionsSheetProps {
  open: boolean;
  onClose: () => void;
  activeTab: 'play' | 'analysis';
  gameMode: GameMode;
  canResign: boolean;
  canUndo: boolean;
  canReview: boolean;
  canPlayFromHere: boolean;
  soundEnabled: boolean;
  showEvalInGame: boolean;
  lanConnected: boolean;
  onFlipBoard: () => void;
  onResign: () => void;
  onRematch: () => void;
  onChangeOpponent: () => void;
  onOpenGameReview: () => void;
  onDisconnectLan: () => void;
  onOpenLanLobby: () => void;
  onOpenChessComImport: () => void;
  onOpenImport: () => void;
  onPlayFromHere: () => void;
  onUndo: () => void;
  onClearBoard: () => void;
  onToggleSound: () => void;
  onToggleShowEval: () => void;
  onOpenTheme: () => void;
}

type SheetIconName =
  | 'flip'
  | 'resign'
  | 'rematch'
  | 'review'
  | 'bot'
  | 'lan'
  | 'disconnect'
  | 'import'
  | 'play'
  | 'undo'
  | 'clear';

function SheetIcon({ name }: { name: SheetIconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="sheet-action-icon"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === 'flip' && (
        <>
          <path d="M7 16V4m0 0L4 7m3-3 3 3" />
          <path d="M17 8v12m0 0-3-3m3 3 3-3" />
        </>
      )}
      {name === 'resign' && (
        <>
          <path d="M5 21V4" />
          <path d="M5 4h11l-2 4 2 4H5" />
        </>
      )}
      {name === 'rematch' && (
        <>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </>
      )}
      {name === 'review' && (
        <>
          <circle cx="11" cy="11" r="6" />
          <path d="m20 20-4.2-4.2" />
        </>
      )}
      {name === 'bot' && (
        <>
          <rect x="5" y="7" width="14" height="12" rx="2.5" />
          <path d="M12 3v4M9 12.5h.01M15 12.5h.01M9.5 16h5" />
        </>
      )}
      {name === 'lan' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </>
      )}
      {name === 'disconnect' && (
        <>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="m16 17 5-5-5-5M21 12H9" />
        </>
      )}
      {name === 'import' && (
        <>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6M12 18v-6M9 15l3 3 3-3" />
        </>
      )}
      {name === 'play' && <polygon points="6 4 20 12 6 20 6 4" />}
      {name === 'undo' && (
        <>
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
        </>
      )}
      {name === 'clear' && (
        <>
          <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
        </>
      )}
    </svg>
  );
}

export function BoardOptionsSheet({
  open,
  onClose,
  activeTab,
  gameMode,
  canResign,
  canUndo,
  canReview,
  canPlayFromHere,
  soundEnabled,
  showEvalInGame,
  lanConnected,
  onFlipBoard,
  onResign,
  onRematch,
  onChangeOpponent,
  onOpenGameReview,
  onDisconnectLan,
  onOpenLanLobby,
  onOpenChessComImport,
  onOpenImport,
  onPlayFromHere,
  onUndo,
  onClearBoard,
  onToggleSound,
  onToggleShowEval,
  onOpenTheme,
}: BoardOptionsSheetProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const { locale, t } = useI18n();
  const {
    uiScale,
    boardScale,
    setUiScale,
    setBoardScale,
    stepUiScale,
    stepBoardScale,
  } = useTheme();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const runAndClose = (fn: () => void) => {
    onClose();
    fn();
  };

  return (
    <dialog
      ref={dialogRef}
      className="board-options-sheet"
      aria-labelledby="board-options-title"
      closedby="any"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={onClose}
    >
      <header className="theme-dialog-header">
        <h1 id="board-options-title" className="dialog-title">
          {t('bar.optionsTitle')}
        </h1>
        <button
          type="button"
          className="btn btn-secondary btn-xs"
          onClick={onClose}
        >
          {t('common.close')}
        </button>
      </header>

      <div className="sheet-toggles-row">
        <button
          type="button"
          className={`btn btn-secondary btn-sm sheet-toggle-btn ${
            soundEnabled ? 'is-toggled' : ''
          }`}
          onClick={onToggleSound}
          aria-pressed={soundEnabled}
        >
          <span>{soundEnabled ? '🔊' : '🔇'}</span>
          <span>{soundEnabled ? t('common.soundOn') : t('common.soundOff')}</span>
        </button>

        <button
          type="button"
          className={`btn btn-secondary btn-sm sheet-toggle-btn ${
            showEvalInGame ? 'is-toggled' : ''
          }`}
          disabled={activeTab === 'play' && gameMode === 'lan'}
          onClick={onToggleShowEval}
          aria-pressed={showEvalInGame}
        >
          <span>Eval</span>
          <span>{showEvalInGame ? 'ON' : 'OFF'}</span>
        </button>

        <button
          type="button"
          className="btn btn-secondary btn-sm sheet-toggle-btn"
          onClick={() => runAndClose(onOpenTheme)}
        >
          <span className="theme-btn-swatch" aria-hidden="true" />
          <span>{t('theme.btnLabel')}</span>
        </button>
      </div>

      <div className="scale-controls-grid sheet-scale-block">
        <div className="scale-control-row">
          <span className="scale-control-label">{t('theme.uiSizeLabel')}</span>
          <div className="scale-stepper">
            <button
              type="button"
              className="btn btn-secondary btn-xs scale-step-btn"
              disabled={uiScale === UI_SCALES[0].id}
              aria-label={`${t('theme.uiSizeLabel')}: ${t('theme.smaller')}`}
              onClick={() => stepUiScale(-1)}
            >
              −
            </button>
            <div className="scale-pills" role="group" aria-label={t('theme.uiSizeLabel')}>
              {UI_SCALES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`scale-pill ${
                    uiScale === preset.id ? 'is-selected' : ''
                  }`}
                  onClick={() => setUiScale(preset.id)}
                >
                  {preset.percentLabel}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-xs scale-step-btn"
              disabled={uiScale === UI_SCALES[UI_SCALES.length - 1].id}
              aria-label={`${t('theme.uiSizeLabel')}: ${t('theme.larger')}`}
              onClick={() => stepUiScale(1)}
            >
              +
            </button>
          </div>
        </div>

        <div className="scale-control-row">
          <span className="scale-control-label">{t('theme.boardSizeLabel')}</span>
          <div className="scale-stepper">
            <button
              type="button"
              className="btn btn-secondary btn-xs scale-step-btn"
              disabled={boardScale === BOARD_SCALES[0].id}
              aria-label={`${t('theme.boardSizeLabel')}: ${t('theme.smaller')}`}
              onClick={() => stepBoardScale(-1)}
            >
              −
            </button>
            <div className="scale-pills" role="group" aria-label={t('theme.boardSizeLabel')}>
              {BOARD_SCALES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`scale-pill ${
                    boardScale === preset.id ? 'is-selected' : ''
                  }`}
                  onClick={() => setBoardScale(preset.id)}
                >
                  {preset.names[locale]}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-xs scale-step-btn"
              disabled={boardScale === BOARD_SCALES[BOARD_SCALES.length - 1].id}
              aria-label={`${t('theme.boardSizeLabel')}: ${t('theme.larger')}`}
              onClick={() => stepBoardScale(1)}
            >
              +
            </button>
          </div>
        </div>
      </div>

      <div className="sheet-action-list">
        <button
          type="button"
          className="sheet-action-btn"
          onClick={() => runAndClose(onFlipBoard)}
        >
          <SheetIcon name="flip" />
          <span>{t('common.flipBoard')}</span>
        </button>

        {activeTab === 'play' ? (
          <>
            {canResign && (
              <button
                type="button"
                className="sheet-action-btn is-danger"
                onClick={() => runAndClose(onResign)}
              >
                <SheetIcon name="resign" />
                <span>{t('common.resign')}</span>
              </button>
            )}

            <button
              type="button"
              className="sheet-action-btn"
              disabled={gameMode === 'lan' && !lanConnected}
              onClick={() => runAndClose(onRematch)}
            >
              <SheetIcon name="rematch" />
              <span>{t('common.rematch')}</span>
            </button>

            {canReview && (
              <button
                type="button"
                className="sheet-action-btn"
                onClick={() => runAndClose(onOpenGameReview)}
              >
                <SheetIcon name="review" />
                <span>{t('play.gameReview')}</span>
              </button>
            )}

            {(gameMode === 'bot' || gameMode === 'bot-vs-bot') && (
              <button
                type="button"
                className="sheet-action-btn"
                onClick={() => runAndClose(onChangeOpponent)}
              >
                <SheetIcon name="bot" />
                <span>
                  {gameMode === 'bot-vs-bot'
                    ? t('play.changeBattle')
                    : t('play.changeBot')}
                </span>
              </button>
            )}

            {gameMode === 'lan' && (
              <>
                <button
                  type="button"
                  className="sheet-action-btn"
                  onClick={() => runAndClose(onOpenLanLobby)}
                >
                  <SheetIcon name="lan" />
                  <span>{t('lan.title')}</span>
                </button>
                <button
                  type="button"
                  className="sheet-action-btn is-danger"
                  onClick={() => runAndClose(onDisconnectLan)}
                >
                  <SheetIcon name="disconnect" />
                  <span>{t('common.disconnect')}</span>
                </button>
              </>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              className="sheet-action-btn"
              onClick={() => runAndClose(onOpenChessComImport)}
            >
              <SheetIcon name="import" />
              <span>{t('play.chessComBtn')}</span>
            </button>

            <button
              type="button"
              className="sheet-action-btn"
              onClick={() => runAndClose(onOpenImport)}
            >
              <SheetIcon name="import" />
              <span>{t('play.importBtn')}</span>
            </button>

            <button
              type="button"
              className="sheet-action-btn"
              disabled={!canPlayFromHere}
              onClick={() => runAndClose(onPlayFromHere)}
            >
              <SheetIcon name="play" />
              <span>{t('play.playFromHere')}</span>
            </button>

            <button
              type="button"
              className="sheet-action-btn"
              disabled={!canUndo}
              onClick={() => runAndClose(onUndo)}
            >
              <SheetIcon name="undo" />
              <span>{t('common.undo')}</span>
            </button>

            <button
              type="button"
              className="sheet-action-btn"
              onClick={() => runAndClose(onClearBoard)}
            >
              <SheetIcon name="clear" />
              <span>{t('common.clearBoard')}</span>
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}
