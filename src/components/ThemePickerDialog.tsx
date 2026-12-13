import { useEffect, useRef } from 'react';
import type { PieceType } from '../game/types';
import { useI18n } from '../i18n/I18nContext';
import { useTheme } from '../theme/ThemeContext';
import {
  BOARD_THEMES,
  PIECE_STYLES,
  THEME_COMBOS,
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
    setBoardTheme,
    setPieceStyle,
    setThemeCombo,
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
