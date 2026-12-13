import { Chess, type Square } from 'chess.js';
import type { MoveRecord, PieceType, PlayerColor } from '../game/types';

export interface SlidingPieceAnim {
  key: string;
  color: PlayerColor;
  type: PieceType;
  from: Square;
  to: Square;
}

export interface CapturedGhostAnim {
  key: string;
  color: PlayerColor;
  type: PieceType;
  square: Square;
}

export interface BoardTransitionAnim {
  id: number;
  pieces: SlidingPieceAnim[];
  capturedGhost: CapturedGhostAnim | null;
}

export function squareToGridPos(
  square: Square,
  orientation: PlayerColor
): { col: number; row: number } {
  const fileIndex = square.charCodeAt(0) - 97; // a=0 .. h=7
  const rankNumber = Number(square[1]); // 1 .. 8

  if (orientation === 'w') {
    return {
      col: fileIndex,
      row: 8 - rankNumber,
    };
  }

  return {
    col: 7 - fileIndex,
    row: rankNumber - 1,
  };
}

function getCastlingRookSquares(
  kingFrom: Square,
  kingTo: Square,
  color: PlayerColor
): { from: Square; to: Square } | null {
  const fileDelta = kingTo.charCodeAt(0) - kingFrom.charCodeAt(0);
  if (Math.abs(fileDelta) !== 2) return null;

  const rank = color === 'w' ? '1' : '8';
  if (fileDelta > 0) {
    return { from: `h${rank}` as Square, to: `f${rank}` as Square };
  }
  return { from: `a${rank}` as Square, to: `d${rank}` as Square };
}

export function computeBoardTransition(params: {
  prevFen: string;
  prevViewIndex: number;
  prevLastMove: MoveRecord | null;
  nextFen: string;
  nextViewIndex: number;
  nextLastMove: MoveRecord | null;
  skipMoveUci?: string | null;
  id: number;
}): BoardTransitionAnim | null {
  const {
    prevFen,
    prevViewIndex,
    prevLastMove,
    nextFen,
    nextViewIndex,
    nextLastMove,
    skipMoveUci,
    id,
  } = params;

  if (prevFen === nextFen) return null;
  const delta = nextViewIndex - prevViewIndex;
  if (Math.abs(delta) !== 1) return null;

  const pieces: SlidingPieceAnim[] = [];
  let capturedGhost: CapturedGhostAnim | null = null;

  if (delta === 1 && nextLastMove) {
    const isSkipped =
      Boolean(skipMoveUci) &&
      (nextLastMove.uci === skipMoveUci ||
        `${nextLastMove.from}${nextLastMove.to}` === skipMoveUci);

    if (!isSkipped) {
      pieces.push({
        key: `${id}-main`,
        color: nextLastMove.color,
        type: nextLastMove.piece,
        from: nextLastMove.from,
        to: nextLastMove.to,
      });
    }

    if (nextLastMove.piece === 'k') {
      const rookMove = getCastlingRookSquares(
        nextLastMove.from,
        nextLastMove.to,
        nextLastMove.color
      );
      if (rookMove) {
        pieces.push({
          key: `${id}-rook`,
          color: nextLastMove.color,
          type: 'r',
          from: rookMove.from,
          to: rookMove.to,
        });
      }
    }

    if (nextLastMove.captured) {
      const prevChess = new Chess(prevFen);
      const targetPiece = prevChess.get(nextLastMove.to);
      const captureSquare: Square = targetPiece
        ? nextLastMove.to
        : (`${nextLastMove.to[0]}${nextLastMove.from[1]}` as Square);

      capturedGhost = {
        key: `${id}-captured`,
        color: nextLastMove.color === 'w' ? 'b' : 'w',
        type: nextLastMove.captured,
        square: captureSquare,
      };
    }
  } else if (delta === -1 && prevLastMove) {
    pieces.push({
      key: `${id}-undo-main`,
      color: prevLastMove.color,
      type: prevLastMove.piece,
      from: prevLastMove.to,
      to: prevLastMove.from,
    });

    if (prevLastMove.piece === 'k') {
      const rookMove = getCastlingRookSquares(
        prevLastMove.from,
        prevLastMove.to,
        prevLastMove.color
      );
      if (rookMove) {
        pieces.push({
          key: `${id}-undo-rook`,
          color: prevLastMove.color,
          type: 'r',
          from: rookMove.to,
          to: rookMove.from,
        });
      }
    }
  }

  if (pieces.length === 0 && !capturedGhost) {
    return null;
  }

  return { id, pieces, capturedGhost };
}
