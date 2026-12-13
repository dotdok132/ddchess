import { useMemo } from 'react';
import { Chess, DEFAULT_POSITION } from 'chess.js';
import type { PieceType, PlayerColor } from '../game/types';
import { PieceIcon } from './ChessPieces';

interface MiniBoardPreviewProps {
  fen?: string;
  orientation?: PlayerColor;
  className?: string;
}

export function MiniBoardPreview({
  fen = DEFAULT_POSITION,
  orientation = 'w',
  className = '',
}: MiniBoardPreviewProps) {
  const cells = useMemo(() => {
    const matrix = new Chess(fen).board();
    const list: Array<{
      key: string;
      isDark: boolean;
      piece: { color: PlayerColor; type: PieceType } | null;
    }> = [];

    for (let rIdx = 0; rIdx < 8; rIdx++) {
      for (let fIdx = 0; fIdx < 8; fIdx++) {
        const boardRow = orientation === 'w' ? rIdx : 7 - rIdx;
        const boardCol = orientation === 'w' ? fIdx : 7 - fIdx;
        const cell = matrix[boardRow][boardCol];
        list.push({
          key: `${boardRow}-${boardCol}`,
          isDark: (boardRow + boardCol) % 2 === 1,
          piece: cell ? { color: cell.color, type: cell.type } : null,
        });
      }
    }
    return list;
  }, [fen, orientation]);

  return (
    <div className={`mini-board ${className}`} aria-hidden="true">
      {cells.map((cell) => (
        <div
          key={cell.key}
          className={`mini-square ${cell.isDark ? 'square-dark' : 'square-light'}`}
        >
          {cell.piece && (
            <PieceIcon
              color={cell.piece.color}
              type={cell.piece.type}
              className="mini-piece-svg"
            />
          )}
        </div>
      ))}
    </div>
  );
}
