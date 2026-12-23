import { useEffect, useRef } from 'react';
import type { PieceType } from '../game/types';
import { useI18n } from '../i18n/I18nContext';
import { useTheme } from '../theme/ThemeContext';
import {
  BOARD_SCALES,
  BOARD_THEMES,
  DEFAULT_BOARD_SCALE,
  DEFAULT_UI_SCALE,
  PIECE_STYLES,
  THEME_COMBOS,
  UI_SCALES,
  getBoardTheme,
} from '../theme/themes';
import { PieceIcon } from './ChessPieces';

interface ThemePickerDialogProps {
  open: boolean;
  onClose: () => void;
}

const PREVIEW_ORDER: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'p'];

export function ThemePickerDialog({ open, onClose }: ThemePickerDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const { locale, t } = useI18n();
  const {
    boardTheme,
    pieceStyle,
    uiScale,
    boardScale,
    setBoardTheme,
    setPieceStyle,
    setThemeCombo,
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

  const activeBoard = getBoardTheme(boardTheme);

  return (
    <dialog
      ref={dialogRef}
      className="theme-picker-dialog"
      aria-labelledby="theme-picker-title"
      closedby="any"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={onClose}
    >
      <header className="theme-dialog-header">
        <h1 id="theme-picker-title" className="dialog-title">
          {t('theme.dialogTitle')}
        </h1>
        <button
          type="button"
          className="btn btn-secondary btn-xs"
          onClick={onClose}
        >
          {t('common.close')}
        </button>
      </header>

      <section className="theme-section" aria-label={t('theme.previewTitle')}>
        <div
          className="theme-live-preview"
          style={{ borderColor: activeBoard.boardBorder }}
        >
          {[0, 1].map((rowIdx) =>
            PREVIEW_ORDER.map((piece, colIdx) => {
              const isDark = (rowIdx + colIdx) % 2 === 1;
              return (
                <div
                  key={`${rowIdx}-${piece}`}
                  className="theme-preview-cell"
                  style={{
                    backgroundColor: isDark
                      ? activeBoard.sqDark
                      : activeBoard.sqLight,
                  }}
                >
                  <PieceIcon
                    color={rowIdx === 0 ? 'b' : 'w'}
                    type={piece}
                    pieceStyle={pieceStyle}
                    className="theme-preview-piece"
                  />
                </div>
              );
            })
          )}
        </div>
      </section>

      <section className="theme-section">
        <div className="theme-section-head">
          <h2 className="theme-section-title">{t('theme.sizeSectionTitle')}</h2>
          {(uiScale !== DEFAULT_UI_SCALE ||
            boardScale !== DEFAULT_BOARD_SCALE) && (
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={() => {
                setUiScale(DEFAULT_UI_SCALE);
                setBoardScale(DEFAULT_BOARD_SCALE);
              }}
            >
              {t('theme.resetSize')}
            </button>
          )}
        </div>
        <div className="scale-controls-grid">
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
      </section>

      <section className="theme-section">
        <h2 className="theme-section-title">{t('theme.presetsTitle')}</h2>
        <div className="theme-combos-row">
          {THEME_COMBOS.map((combo) => {
            const isSelected =
              combo.boardTheme === boardTheme && combo.pieceStyle === pieceStyle;
            return (
              <button
                key={combo.id}
                type="button"
                className={`theme-combo-pill ${isSelected ? 'is-selected' : ''}`}
                onClick={() => setThemeCombo(combo.boardTheme, combo.pieceStyle)}
              >
                {combo.names[locale]}
              </button>
            );
          })}
        </div>
      </section>

      <section className="theme-section">
        <h2 className="theme-section-title">{t('theme.piecesTitle')}</h2>
        <div className="theme-pieces-grid">
          {PIECE_STYLES.map((style) => {
            const isSelected = style.id === pieceStyle;
            return (
              <button
                key={style.id}
                type="button"
                className={`theme-card ${isSelected ? 'is-selected' : ''}`}
                onClick={() => setPieceStyle(style.id)}
              >
                <div
                  className="theme-piece-swatch"
                  style={{
                    background: `linear-gradient(135deg, ${activeBoard.sqLight} 50%, ${activeBoard.sqDark} 50%)`,
                  }}
                >
                  <PieceIcon
                    color="w"
                    type="n"
                    pieceStyle={style.id}
                    className="theme-swatch-piece"
                  />
                  <PieceIcon
                    color="b"
                    type="k"
                    pieceStyle={style.id}
                    className="theme-swatch-piece"
                  />
                </div>
                <span className="theme-card-label">{style.names[locale]}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="theme-section">
        <h2 className="theme-section-title">{t('theme.boardTitle')}</h2>
        <div className="theme-boards-grid">
          {BOARD_THEMES.map((bt) => {
            const isSelected = bt.id === boardTheme;
            return (
              <button
                key={bt.id}
                type="button"
                className={`theme-card ${isSelected ? 'is-selected' : ''}`}
                onClick={() => setBoardTheme(bt.id)}
              >
                <div
                  className="theme-board-swatch"
                  style={{ borderColor: bt.boardBorder }}
                >
                  <span style={{ backgroundColor: bt.sqLight }} />
                  <span style={{ backgroundColor: bt.sqDark }} />
                  <span style={{ backgroundColor: bt.sqDark }} />
                  <span style={{ backgroundColor: bt.sqLight }} />
                </div>
                <span className="theme-card-label">{bt.names[locale]}</span>
              </button>
            );
          })}
        </div>
      </section>
    </dialog>
  );
}
