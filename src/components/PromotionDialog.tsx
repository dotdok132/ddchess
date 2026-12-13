import { useEffect, useRef } from 'react';
import type { PromotionPiece, PromotionRequest } from '../game/types';
import { useI18n } from '../i18n/I18nContext';
import type { TranslationKey } from '../i18n/translations';
import { PieceIcon } from './ChessPieces';

interface PromotionDialogProps {
  request: PromotionRequest | null;
  onSelect: (piece: PromotionPiece) => void;
  onCancel: () => void;
}

const PROMOTION_OPTIONS: Array<{ piece: PromotionPiece; labelKey: TranslationKey }> = [
  { piece: 'q', labelKey: 'promo.q' },
  { piece: 'r', labelKey: 'promo.r' },
  { piece: 'b', labelKey: 'promo.b' },
  { piece: 'n', labelKey: 'promo.n' },
];

export function PromotionDialog({
  request,
  onSelect,
  onCancel,
}: PromotionDialogProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (request && !dialog.open) {
      dialog.showModal();
    } else if (!request && dialog.open) {
      dialog.close();
    }
  }, [request]);

  return (
    <dialog
      ref={dialogRef}
      className="promotion-dialog"
      aria-labelledby="promotion-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      <h1 id="promotion-dialog-title" className="dialog-title">
        {t('promo.title')}
      </h1>
      <p className="dialog-subtitle">
        {t('promo.subtitle', { square: request?.to ?? '' })}
      </p>

      <div className="promotion-grid">
        {PROMOTION_OPTIONS.map((opt) => (
          <button
            key={opt.piece}
            type="button"
            className="promotion-option"
            autoFocus={opt.piece === 'q'}
            onClick={() => onSelect(opt.piece)}
          >
            <PieceIcon
              color={request?.color ?? 'w'}
              type={opt.piece}
              className="promotion-piece-svg"
            />
            <span>{t(opt.labelKey)}</span>
          </button>
        ))}
      </div>

      <div className="dialog-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          {t('common.cancel')}
        </button>
      </div>
    </dialog>
  );
}
