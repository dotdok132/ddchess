import { useEffect, useRef } from 'react';
import type { PromotionPiece, PromotionRequest } from '../game/types';
import { PieceIcon } from './ChessPieces';

interface PromotionDialogProps {
  request: PromotionRequest | null;
  onSelect: (piece: PromotionPiece) => void;
  onCancel: () => void;
}

const PROMOTION_OPTIONS: Array<{ piece: PromotionPiece; label: string }> = [
  { piece: 'q', label: 'Ферзь' },
  { piece: 'r', label: 'Ладья' },
  { piece: 'b', label: 'Слон' },
  { piece: 'n', label: 'Конь' },
];

export function PromotionDialog({
  request,
  onSelect,
  onCancel,
}: PromotionDialogProps) {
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
        Превращение пешки
      </h1>
      <p className="dialog-subtitle">Выберите фигуру для поля {request?.to}</p>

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
            <span>{opt.label}</span>
          </button>
        ))}
      </div>

      <div className="dialog-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Отмена
        </button>
      </div>
    </dialog>
  );
}
