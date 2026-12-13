import { Chess, type Move, type Square } from 'chess.js';
import type { EvalScore, MoveRecord, PieceType } from '../game/types';

export type CoachClassification =
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

const PIECE_ACC: Record<PieceType, string> = {
  p: 'пешку',
  n: 'коня',
  b: 'слона',
  r: 'ладью',
  q: 'ферзя',
  k: 'короля',
};

const PIECE_NOM: Record<PieceType, string> = {
  p: 'пешка',
  n: 'конь',
  b: 'слон',
  r: 'ладья',
  q: 'ферзь',
  k: 'король',
};

const PIECE_VALUE: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

const CENTRAL_SQUARES = new Set<string>(['c4', 'd4', 'e4', 'c5', 'd5', 'e5']);

function parseAndPlayUci(chess: Chess, uci: string): Move | null {
  if (!uci || uci.length < 4) return null;
  try {
    const from = uci.slice(0, 2) as Square;
    const to = uci.slice(2, 4) as Square;
    const promotion = uci[4] as 'q' | 'r' | 'b' | 'n' | undefined;
    return chess.move({ from, to, promotion });
  } catch {
    return null;
  }
}

export function pvToSanLine(
  fen: string,
  pvUci: string[],
  maxPlies = 4
): string[] {
  if (!pvUci || pvUci.length === 0) return [];
  try {
    const chess = new Chess(fen);
    const out: string[] = [];
    for (const uci of pvUci.slice(0, maxPlies)) {
      const move = parseAndPlayUci(chess, uci);
      if (!move) break;
      out.push(move.san);
    }
    return out;
  } catch {
    return [];
  }
}

interface RefutationFinding {
  kind:
    | 'walked_into_mate'
    | 'hung_moved_piece'
    | 'hung_other_piece'
    | 'tactical_loss'
    | 'check_pressure'
    | 'positional';
  lostPiece?: PieceType;
  lostSquare?: Square;
  refutationSan?: string;
  mateIn?: number;
}

function analyzeRefutation(
  fenAfter: string,
  playedMove: MoveRecord,
  refutationPv: string[],
  evalAfter: EvalScore
): RefutationFinding {
  const moverColor = playedMove.color;
  const oppMate =
    evalAfter.type === 'mate' &&
    ((moverColor === 'w' && evalAfter.value < 0) ||
      (moverColor === 'b' && evalAfter.value > 0));

  try {
    const chess = new Chess(fenAfter);
    const simulated: Move[] = [];

    for (const uci of refutationPv.slice(0, 4)) {
      const m = parseAndPlayUci(chess, uci);
      if (!m) break;
      simulated.push(m);
    }

    const first = simulated[0];

    if (oppMate) {
      return {
        kind: 'walked_into_mate',
        refutationSan: first?.san,
        mateIn: Math.abs(evalAfter.value),
      };
    }

    if (first && first.captured) {
      if (first.to === playedMove.to) {
        return {
          kind: 'hung_moved_piece',
          lostPiece: first.captured,
          lostSquare: first.to,
          refutationSan: first.san,
        };
      }
      return {
        kind: 'hung_other_piece',
        lostPiece: first.captured,
        lostSquare: first.to,
        refutationSan: first.san,
      };
    }

    // Look for material lost on move 2 or 3 of the refutation (e.g. fork / skewer)
    let bestOppCapture: Move | null = null;
    for (let i = 1; i < simulated.length; i++) {
      const m = simulated[i];
      if (m.color !== moverColor && m.captured) {
        if (
          !bestOppCapture ||
          PIECE_VALUE[m.captured] > PIECE_VALUE[bestOppCapture.captured!]
        ) {
          bestOppCapture = m;
        }
      }
    }

    if (bestOppCapture && bestOppCapture.captured) {
      return {
        kind: 'tactical_loss',
        lostPiece: bestOppCapture.captured,
        lostSquare: bestOppCapture.to,
        refutationSan: first?.san,
      };
    }

    if (first && (first.san.includes('+') || first.san.includes('#'))) {
      return {
        kind: 'check_pressure',
        refutationSan: first.san,
      };
    }

    // Fallback: if PV was empty, check if an opponent capture is immediately available
    if (!first) {
      const oppCaptures = chess
        .moves({ verbose: true })
        .filter((m) => Boolean(m.captured))
        .sort(
          (a, b) =>
            PIECE_VALUE[b.captured!] - PIECE_VALUE[a.captured!]
        );
      if (oppCaptures.length > 0 && oppCaptures[0].captured) {
        const cap = oppCaptures[0];
        return {
          kind:
            cap.to === playedMove.to ? 'hung_moved_piece' : 'hung_other_piece',
          lostPiece: cap.captured,
          lostSquare: cap.to,
          refutationSan: cap.san,
        };
      }
    }

    return {
      kind: 'positional',
      refutationSan: first?.san,
    };
  } catch {
    return { kind: 'positional' };
  }
}

function describeBestAlternativeClause(
  fenBefore: string,
  bestMoveUci: string | null,
  bestMoveSan: string | null
): string | null {
  if (!bestMoveUci || !bestMoveSan) return null;

  try {
    const chess = new Chess(fenBefore);
    const move = parseAndPlayUci(chess, bestMoveUci);
    if (!move) return `а лучше было сыграть ${bestMoveSan}`;

    if (move.san.includes('#')) {
      return `а можно было сразу поставить мат ходом ${move.san}`;
    }

    if (move.flags.includes('k') || move.flags.includes('q')) {
      return `а лучше было увести короля в рокировку (${move.san})`;
    }

    if (move.promotion) {
      return `а можно было провести пешку (${move.san})`;
    }

    if (move.captured) {
      return `а можно было забрать ${PIECE_ACC[move.captured]} ходом ${move.san}`;
    }

    if (move.san.includes('+')) {
      return `а сильнее было дать шах ${move.san}`;
    }

    const homeRank = move.color === 'w' ? '1' : '8';
    if (
      (move.piece === 'n' || move.piece === 'b') &&
      move.from[1] === homeRank
    ) {
      return `а лучше было вывести ${PIECE_ACC[move.piece]} на ${move.to} (${move.san})`;
    }

    if (move.piece === 'p' && CENTRAL_SQUARES.has(move.to)) {
      return `а стоило занять центр пешкой (${move.san})`;
    }

    if (move.piece === 'r') {
      return `а лучше было активизировать ладью ходом ${move.san}`;
    }

    return `а лучше было сыграть ${move.san}`;
  } catch {
    return `а лучше было сыграть ${bestMoveSan}`;
  }
}

function describePositiveMove(
  fenBefore: string,
  playedMove: MoveRecord,
  classification: CoachClassification
): string {
  if (playedMove.san.includes('#')) {
    return 'Решающий матовый удар — партия завершена.';
  }

  try {
    const chess = new Chess(fenBefore);
    const m = parseAndPlayUci(chess, playedMove.uci);
    if (!m) {
      return classification === 'great'
        ? 'Сильный тактический ход, меняющий позицию в твою пользу.'
        : 'Точный ход по оценке движка.';
    }

    if (m.flags.includes('k') || m.flags.includes('q')) {
      return 'Король уходит в безопасность, а ладья включается в игру.';
    }

    if (m.promotion) {
      return 'Превращение пешки даёт решающий материальный перевес.';
    }

    if (m.captured) {
      if (classification === 'great') {
        return `Отличный расчёт — ты выгодно забираешь ${PIECE_ACC[m.captured]} на ${m.to}.`;
      }
      return `Точное взятие ${PIECE_ACC[m.captured]} на ${m.to}.`;
    }

    if (m.san.includes('+')) {
      return 'Точный шах с захватом инициативы.';
    }

    const homeRank = m.color === 'w' ? '1' : '8';
    if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === homeRank) {
      return `Хорошее развитие: ${PIECE_NOM[m.piece]} выходит на активную позицию ${m.to}.`;
    }

    if (m.piece === 'p' && CENTRAL_SQUARES.has(m.to)) {
      return `Грамотная борьба за центр ходом ${m.san}.`;
    }
  } catch {
    // Fall through to generic praise
  }

  if (classification === 'great') {
    return 'Отличный ход! Найдена сильнейшая идея в острой позиции.';
  }
  if (classification === 'best') {
    return 'Лучший ход по оценке Stockfish.';
  }
  if (classification === 'excellent') {
    return 'Сильный ход, позиция остаётся крепкой.';
  }
  return 'Хороший, надёжный ход.';
}

export function explainReviewedMove(params: {
  fenBefore: string;
  fenAfter: string;
  playedMove: MoveRecord;
  classification: CoachClassification;
  evalBefore: EvalScore;
  evalAfter: EvalScore;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  refutationPv: string[];
}): string {
  const {
    fenBefore,
    fenAfter,
    playedMove,
    classification,
    evalBefore,
    evalAfter,
    bestMoveUci,
    bestMoveSan,
    refutationPv,
  } = params;

  if (
    classification === 'great' ||
    classification === 'best' ||
    classification === 'excellent' ||
    classification === 'good'
  ) {
    return describePositiveMove(fenBefore, playedMove, classification);
  }

  const moverColor = playedMove.color;
  const missedOwnMate =
    evalBefore.type === 'mate' &&
    ((moverColor === 'w' && evalBefore.value > 0) ||
      (moverColor === 'b' && evalBefore.value < 0)) &&
    !(
      evalAfter.type === 'mate' &&
      ((moverColor === 'w' && evalAfter.value > 0) ||
        (moverColor === 'b' && evalAfter.value < 0))
    );

  const finding = analyzeRefutation(
    fenAfter,
    playedMove,
    refutationPv,
    evalAfter
  );

  const altClause = describeBestAlternativeClause(
    fenBefore,
    bestMoveUci,
    bestMoveSan
  );

  let problemClause: string;

  if (finding.kind === 'walked_into_mate') {
    const mateSuffix = finding.mateIn ? ` в ${finding.mateIn} ход.` : '';
    problemClause = finding.refutationSan
      ? `Опасный ход — ты попадаешь под мат${mateSuffix} после ${finding.refutationSan}`
      : `Ты попадаешь под форсированный мат${mateSuffix}`;
  } else if (missedOwnMate) {
    problemClause = 'Упущен форсированный мат';
  } else if (finding.kind === 'hung_moved_piece' && finding.lostPiece) {
    problemClause = finding.refutationSan
      ? `Ты подставил ${PIECE_ACC[finding.lostPiece]} на ${finding.lostSquare} под бой (${finding.refutationSan})`
      : `Ты подставил ${PIECE_ACC[finding.lostPiece]} на ${finding.lostSquare} под бой`;
  } else if (finding.kind === 'hung_other_piece' && finding.lostPiece) {
    problemClause = finding.refutationSan
      ? `Ты зевнул ${PIECE_ACC[finding.lostPiece]} на ${finding.lostSquare} — соперник забирает (${finding.refutationSan})`
      : `Ты зевнул ${PIECE_ACC[finding.lostPiece]} на ${finding.lostSquare}`;
  } else if (finding.kind === 'tactical_loss' && finding.lostPiece) {
    problemClause = finding.refutationSan
      ? `Тактический просчёт: после ${finding.refutationSan} теряется ${PIECE_NOM[finding.lostPiece]} на ${finding.lostSquare}`
      : `Тактический просчёт — в ближайшие ходы теряется ${PIECE_NOM[finding.lostPiece]}`;
  } else if (finding.kind === 'check_pressure' && finding.refutationSan) {
    problemClause = `Ход ослабляет короля и позволяет сопернику перехватить атаку шахом ${finding.refutationSan}`;
  } else {
    const prefix =
      classification === 'blunder'
        ? 'Грубая ошибка: оценка резко ухудшается'
        : classification === 'mistake'
          ? 'Ошибка — теряется важный темп или преимущество'
          : 'Неточность, позволяющая сопернику уравнять или перехватить инициативу';
    problemClause = finding.refutationSan
      ? `${prefix} (сильнее ответ ${finding.refutationSan})`
      : prefix;
  }

  if (altClause) {
    return `${problemClause}, ${altClause}.`;
  }
  return `${problemClause}.`;
}
