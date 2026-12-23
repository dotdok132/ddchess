import type { Square } from 'chess.js';
import type { EngineScore } from '../engine/uciParser';

export type PlayerColor = 'w' | 'b';
export type SideChoice = 'w' | 'b' | 'random';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

export interface MoveRecord {
  ply: number;
  san: string;
  uci: string;
  from: Square;
  to: Square;
  color: PlayerColor;
  piece: PieceType;
  captured?: PieceType;
  promotion?: PromotionPiece;
  fenAfter: string;
}

export interface EvalScore extends EngineScore {
  depth?: number;
  isTerminal?: boolean;
}

export type GameStatus =
  | 'playing'
  | 'checkmate'
  | 'stalemate'
  | 'draw_repetition'
  | 'draw_fifty'
  | 'draw_insufficient'
  | 'draw_other'
  | 'draw_agreed'
  | 'resigned'
  | 'timeout';

export interface GameStatusInfo {
  status: GameStatus;
  turn: PlayerColor;
  inCheck: boolean;
  winner: PlayerColor | null;
  kingSquareInCheck: Square | null;
  label: string;
}

export interface PromotionRequest {
  from: Square;
  to: Square;
  color: PlayerColor;
}

export interface CapturedSummary {
  /** Pieces captured BY White (black piece symbols) */
  capturedByWhite: PieceType[];
  /** Pieces captured BY Black (white piece symbols) */
  capturedByBlack: PieceType[];
  /** Net material advantage in pawns (> 0 White ahead, < 0 Black ahead) */
  materialDiff: number;
}
