import { Chess, DEFAULT_POSITION, type Square } from 'chess.js';
import type {
  CapturedSummary,
  EvalScore,
  GameStatusInfo,
  MoveRecord,
  PieceType,
  PlayerColor,
  PromotionPiece,
} from './types';

export { DEFAULT_POSITION };

const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const STARTING_COUNTS: Record<Exclude<PieceType, 'k'>, number> = {
  q: 1,
  r: 2,
  b: 2,
  n: 2,
  p: 8,
};

const CAPTURE_ORDER: Exclude<PieceType, 'k'>[] = ['q', 'r', 'b', 'n', 'p'];

export function createChessFromMoves(
  moves: MoveRecord[],
  initialFen: string = DEFAULT_POSITION
): Chess {
  const chess = new Chess(initialFen);
  for (const move of moves) {
    chess.move({
      from: move.from,
      to: move.to,
      promotion: move.promotion,
    });
  }
  return chess;
}

export function findKingSquare(chess: Chess, color: PlayerColor): Square | null {
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (piece && piece.type === 'k' && piece.color === color) {
        return piece.square;
      }
    }
  }
  return null;
}

export function analyzePositionStatus(
  fenOrChess: string | Chess
): GameStatusInfo {
  const chess =
    typeof fenOrChess === 'string' ? new Chess(fenOrChess) : fenOrChess;
  const turn = chess.turn();
  const inCheck = chess.isCheck();
  const kingSquareInCheck = inCheck ? findKingSquare(chess, turn) : null;

  if (chess.isCheckmate()) {
    const winner: PlayerColor = turn === 'w' ? 'b' : 'w';
    return {
      status: 'checkmate',
      turn,
      inCheck: true,
      winner,
      kingSquareInCheck,
      label: winner === 'w' ? 'Мат! Белые победили' : 'Мат! Чёрные победили',
    };
  }

  if (chess.isStalemate()) {
    return {
      status: 'stalemate',
      turn,
      inCheck: false,
      winner: null,
      kingSquareInCheck: null,
      label: 'Пат — ничья',
    };
  }

  if (chess.isThreefoldRepetition()) {
    return {
      status: 'draw_repetition',
      turn,
      inCheck,
      winner: null,
      kingSquareInCheck,
      label: 'Ничья (троекратное повторение)',
    };
  }

  if (chess.isDrawByFiftyMoves()) {
    return {
      status: 'draw_fifty',
      turn,
      inCheck,
      winner: null,
      kingSquareInCheck,
      label: 'Ничья (правило 50 ходов)',
    };
  }

  if (chess.isInsufficientMaterial()) {
    return {
      status: 'draw_insufficient',
      turn,
      inCheck,
      winner: null,
      kingSquareInCheck,
      label: 'Ничья (недостаточно материала)',
    };
  }

  if (chess.isDraw()) {
    return {
      status: 'draw_other',
      turn,
      inCheck,
      winner: null,
      kingSquareInCheck,
      label: 'Ничья',
    };
  }

  return {
    status: 'playing',
    turn,
    inCheck,
    winner: null,
    kingSquareInCheck,
    label: turn === 'w' ? 'Ход белых' : 'Ход чёрных',
  };
}

export function getCapturedAndMaterial(fen: string): CapturedSummary {
  const chess = new Chess(fen);
  const board = chess.board();

  const onBoard: Record<PlayerColor, Record<PieceType, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  };

  let whiteMaterial = 0;
  let blackMaterial = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell) continue;
      onBoard[cell.color][cell.type]++;
      if (cell.color === 'w') {
        whiteMaterial += PIECE_VALUES[cell.type];
      } else {
        blackMaterial += PIECE_VALUES[cell.type];
      }
    }
  }

  const capturedByWhite: PieceType[] = [];
  const capturedByBlack: PieceType[] = [];

  for (const piece of CAPTURE_ORDER) {
    const missingBlack = Math.max(0, STARTING_COUNTS[piece] - onBoard.b[piece]);
    for (let i = 0; i < missingBlack; i++) {
      capturedByWhite.push(piece);
    }
    const missingWhite = Math.max(0, STARTING_COUNTS[piece] - onBoard.w[piece]);
    for (let i = 0; i < missingWhite; i++) {
      capturedByBlack.push(piece);
    }
  }

  return {
    capturedByWhite,
    capturedByBlack,
    materialDiff: whiteMaterial - blackMaterial,
  };
}

/**
 * Maps centipawn/mate evaluation (from White's perspective) to White's bar percentage [4..96],
 * or 100 / 0 for mate. Uses Lichess winning-chance sigmoid curve.
 */
export function evalToWhitePercent(evalScore: EvalScore): number {
  if (evalScore.type === 'mate') {
    if (evalScore.value > 0) return 100;
    if (evalScore.value < 0) return 0;
    return 50;
  }

  const cp = Math.max(-2000, Math.min(2000, evalScore.value));
  const winChance = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
  return Math.max(4, Math.min(96, winChance));
}

export function formatEvalText(evalScore: EvalScore): string {
  if (evalScore.type === 'mate') {
    if (evalScore.value === 0) return '#';
    const abs = Math.abs(evalScore.value);
    return evalScore.value > 0 ? `+M${abs}` : `-M${abs}`;
  }

  const rounded = Math.round(evalScore.value / 10) / 10;
  if (Math.abs(rounded) < 0.05) return '0.0';
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${rounded.toFixed(1)}`;
}

export function getTerminalEval(statusInfo: GameStatusInfo): EvalScore | null {
  if (statusInfo.status === 'checkmate') {
    return {
      type: 'mate',
      value: statusInfo.winner === 'w' ? 1 : -1,
      isTerminal: true,
    };
  }
  if (statusInfo.status === 'resigned' || statusInfo.status === 'timeout') {
    return null;
  }
  if (statusInfo.status !== 'playing') {
    return {
      type: 'cp',
      value: 0,
      isTerminal: true,
    };
  }
  return null;
}

export function buildPgn(
  moves: MoveRecord[],
  playerColor: PlayerColor,
  elo: number,
  statusInfo: GameStatusInfo,
  botName = 'Stockfish',
  whiteLabelOverride?: string,
  blackLabelOverride?: string,
  initialFen: string = DEFAULT_POSITION
): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
  const whiteName =
    whiteLabelOverride ?? (playerColor === 'w' ? 'Игрок' : `${botName} (${elo})`);
  const blackName =
    blackLabelOverride ?? (playerColor === 'b' ? 'Игрок' : `${botName} (${elo})`);

  let result = '*';
  if (
    statusInfo.status === 'checkmate' ||
    statusInfo.status === 'resigned' ||
    statusInfo.status === 'timeout'
  ) {
    result = statusInfo.winner === 'w' ? '1-0' : '0-1';
  } else if (statusInfo.status !== 'playing') {
    result = '1/2-1/2';
  }

  const headers = [
    '[Event "Офлайн партия DDChess"]',
    '[Site "DDChess Local"]',
    `[Date "${date}"]`,
    `[White "${whiteName}"]`,
    `[Black "${blackName}"]`,
    `[Result "${result}"]`,
  ];

  if (initialFen !== DEFAULT_POSITION) {
    headers.push('[SetUp "1"]');
    headers.push(`[FEN "${initialFen}"]`);
  }

  const moveTokens: string[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    const moveNumber = Math.floor(i / 2) + 1;
    const whiteMove = moves[i];
    const blackMove = moves[i + 1];
    if (blackMove) {
      moveTokens.push(`${moveNumber}. ${whiteMove.san} ${blackMove.san}`);
    } else {
      moveTokens.push(`${moveNumber}. ${whiteMove.san}`);
    }
  }

  if (result !== '*') {
    moveTokens.push(result);
  }

  return `${headers.join('\n')}\n\n${moveTokens.join(' ').trim() || '*'}`;
}

export interface ImportedGameHeaders {
  white?: string;
  black?: string;
  whiteElo?: number;
  blackElo?: number;
}

export type ParseImportedGameResult =
  | {
      ok: true;
      initialFen: string;
      moves: MoveRecord[];
      headers?: ImportedGameHeaders;
    }
  | { ok: false; error: 'empty' | 'invalid' };

function parsePositiveElo(raw?: string): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '?') return undefined;
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value <= 0) return undefined;
  return value;
}

function cleanHeaderName(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '?') return undefined;
  return trimmed;
}

export function parseImportedGame(input: string): ParseImportedGameResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }

  // First try parsing as a raw FEN string
  try {
    const fenChess = new Chess(trimmed);
    return {
      ok: true,
      initialFen: fenChess.fen(),
      moves: [],
    };
  } catch {
    // Not a bare FEN; fall through to PGN parsing
  }

  try {
    const pgnChess = new Chess();
    pgnChess.loadPgn(trimmed);
    const headers = pgnChess.getHeaders();
    const startFen = headers.FEN ? new Chess(headers.FEN).fen() : DEFAULT_POSITION;
    const history = pgnChess.history({ verbose: true });

    const replay = new Chess(startFen);
    const moves: MoveRecord[] = [];
    for (let i = 0; i < history.length; i++) {
      const h = history[i];
      const res = replay.move({
        from: h.from,
        to: h.to,
        promotion: h.promotion as PromotionPiece | undefined,
      });
      if (!res) {
        return { ok: false, error: 'invalid' };
      }
      moves.push({
        ply: i + 1,
        san: res.san,
        uci: `${res.from}${res.to}${res.promotion ?? ''}`,
        from: res.from,
        to: res.to,
        color: res.color,
        piece: res.piece,
        captured: res.captured,
        promotion: res.promotion as PromotionPiece | undefined,
        fenAfter: replay.fen(),
      });
    }

    const white = cleanHeaderName(headers.White);
    const black = cleanHeaderName(headers.Black);
    const whiteElo = parsePositiveElo(headers.WhiteElo);
    const blackElo = parsePositiveElo(headers.BlackElo);
    const importedHeaders: ImportedGameHeaders | undefined =
      white || black || whiteElo !== undefined || blackElo !== undefined
        ? {
            ...(white ? { white } : {}),
            ...(black ? { black } : {}),
            ...(whiteElo !== undefined ? { whiteElo } : {}),
            ...(blackElo !== undefined ? { blackElo } : {}),
          }
        : undefined;

    return {
      ok: true,
      initialFen: startFen,
      moves,
      ...(importedHeaders ? { headers: importedHeaders } : {}),
    };
  } catch {
    return { ok: false, error: 'invalid' };
  }
}

export function isPromotionMove(
  fen: string,
  from: Square,
  to: Square
): boolean {
  const chess = new Chess(fen);
  const candidates = chess.moves({ square: from, verbose: true });
  return candidates.some((m) => m.to === to && Boolean(m.promotion));
}


export function computeUndoTargetLength(params: {
  gameMode: 'bot' | 'bot-vs-bot' | 'local-2p' | 'lan' | 'analysis';
  moves: readonly Pick<MoveRecord, 'color'>[];
  playerColor: PlayerColor;
  matchFinalized: boolean;
  hasForcedOutcome: boolean;
  baseTurn: PlayerColor;
}): { allowed: boolean; nextLength: number } {
  const {
    gameMode,
    moves,
    playerColor,
    matchFinalized,
    hasForcedOutcome,
    baseTurn,
  } = params;

  if (gameMode === 'lan' || gameMode === 'bot-vs-bot') {
    return { allowed: false, nextLength: moves.length };
  }

  if (gameMode === 'analysis') {
    return {
      allowed: moves.length > 0,
      nextLength: Math.max(0, moves.length - 1),
    };
  }

  if (matchFinalized) {
    return { allowed: false, nextLength: moves.length };
  }

  if (moves.length === 0 && !hasForcedOutcome) {
    return { allowed: false, nextLength: 0 };
  }

  if (moves.length === 0 && hasForcedOutcome) {
    return { allowed: true, nextLength: 0 };
  }

  if (
    gameMode === 'bot' &&
    hasForcedOutcome &&
    moves.length < 2 &&
    baseTurn === playerColor
  ) {
    return { allowed: true, nextLength: moves.length };
  }

  if (gameMode === 'bot') {
    const lastMove = moves[moves.length - 1];
    const pliesToRemove =
      lastMove.color !== playerColor && moves.length >= 2 ? 2 : 1;
    return {
      allowed: true,
      nextLength: Math.max(0, moves.length - pliesToRemove),
    };
  }

  return {
    allowed: true,
    nextLength: Math.max(0, moves.length - 1),
  };
}
