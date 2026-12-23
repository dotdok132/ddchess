import { Chess, type Move, type Square } from 'chess.js';
import type { EvalScore, MoveRecord, PieceType } from '../game/types';
import type { Locale } from '../i18n/types';

export type CoachClassification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

const PIECE_ACC: Record<Locale, Record<PieceType, string>> = {
  ru: {
    p: 'пешку',
    n: 'коня',
    b: 'слона',
    r: 'ладью',
    q: 'ферзя',
    k: 'короля',
  },
  uk: {
    p: 'пішака',
    n: 'коня',
    b: 'слона',
    r: 'туру',
    q: 'ферзя',
    k: 'короля',
  },
  en: {
    p: 'pawn',
    n: 'knight',
    b: 'bishop',
    r: 'rook',
    q: 'queen',
    k: 'king',
  },
  tok: {
    p: 'jan lili',
    n: 'soweli tawa',
    b: 'jan sona',
    r: 'tomo awen',
    q: 'jan lawa meli',
    k: 'jan lawa',
  },
};

const PIECE_NOM: Record<Locale, Record<PieceType, string>> = {
  ru: {
    p: 'пешка',
    n: 'конь',
    b: 'слон',
    r: 'ладья',
    q: 'ферзь',
    k: 'король',
  },
  uk: {
    p: 'пішак',
    n: 'кінь',
    b: 'слон',
    r: 'тура',
    q: 'ферзь',
    k: 'король',
  },
  en: PIECE_ACC.en,
  tok: PIECE_ACC.tok,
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
  bestMoveSan: string | null,
  locale: Locale
): string | null {
  if (!bestMoveUci || !bestMoveSan) return null;

  const fallback =
    locale === 'uk'
      ? `а краще було зіграти ${bestMoveSan}`
      : locale === 'en'
        ? `whereas ${bestMoveSan} was stronger`
        : locale === 'tok'
          ? `taso tawa ${bestMoveSan} li pona mute`
          : `а лучше было сыграть ${bestMoveSan}`;

  try {
    const chess = new Chess(fenBefore);
    const move = parseAndPlayUci(chess, bestMoveUci);
    if (!move) return fallback;

    const acc = PIECE_ACC[locale];

    if (move.san.includes('#')) {
      if (locale === 'uk') return `а можна було одразу поставити мат ходом ${move.san}`;
      if (locale === 'en') return `when ${move.san} delivered checkmate right away`;
      if (locale === 'tok') return `taso tawa ${move.san} li pini anpa lon tenpo ni`;
      return `а можно было сразу поставить мат ходом ${move.san}`;
    }

    if (move.flags.includes('k') || move.flags.includes('q')) {
      if (locale === 'uk') return `а краще було сховати короля у рокіровку (${move.san})`;
      if (locale === 'en') return `when castling (${move.san}) kept the king safe`;
      if (locale === 'tok') return `taso tomo awen (${move.san}) li pona e jan lawa`;
      return `а лучше было увести короля в рокировку (${move.san})`;
    }

    if (move.promotion) {
      if (locale === 'uk') return `а можна було провести пішака (${move.san})`;
      if (locale === 'en') return `when promoting the pawn (${move.san}) was available`;
      if (locale === 'tok') return `taso jan lili li ken kama suli (${move.san})`;
      return `а можно было провести пешку (${move.san})`;
    }

    if (move.captured) {
      if (locale === 'uk') return `а можна було забрати ${acc[move.captured]} ходом ${move.san}`;
      if (locale === 'en') return `when winning the ${acc[move.captured]} with ${move.san} was best`;
      if (locale === 'tok') return `taso sina ken jo e ${acc[move.captured]} kepeken ${move.san}`;
      return `а можно было забрать ${acc[move.captured]} ходом ${move.san}`;
    }

    if (move.san.includes('+')) {
      if (locale === 'uk') return `а сильніше було дати шах ${move.san}`;
      if (locale === 'en') return `when the check ${move.san} seized the initiative`;
      if (locale === 'tok') return `taso utala ${move.san} tawa jan lawa li wawa`;
      return `а сильнее было дать шах ${move.san}`;
    }

    const homeRank = move.color === 'w' ? '1' : '8';
    if (
      (move.piece === 'n' || move.piece === 'b') &&
      move.from[1] === homeRank
    ) {
      if (locale === 'uk') return `а краще було вивести ${acc[move.piece]} на ${move.to} (${move.san})`;
      if (locale === 'en') return `when developing the ${acc[move.piece]} to ${move.to} (${move.san}) was better`;
      if (locale === 'tok') return `taso tawa ${acc[move.piece]} tawa ma ${move.to} (${move.san}) li pona`;
      return `а лучше было вывести ${acc[move.piece]} на ${move.to} (${move.san})`;
    }

    if (move.piece === 'p' && CENTRAL_SQUARES.has(move.to)) {
      if (locale === 'uk') return `а варто було зайняти центр пішаком (${move.san})`;
      if (locale === 'en') return `when claiming the center with ${move.san} was stronger`;
      if (locale === 'tok') return `taso jan lili lon insa supa (${move.san}) li pona`;
      return `а стоило занять центр пешкой (${move.san})`;
    }

    if (move.piece === 'r') {
      if (locale === 'uk') return `а краще було активізувати туру ходом ${move.san}`;
      if (locale === 'en') return `when activating the rook with ${move.san} was stronger`;
      if (locale === 'tok') return `taso tawa tomo awen (${move.san}) li wawa`;
      return `а лучше было активизировать ладью ходом ${move.san}`;
    }

    if (locale === 'uk') return `а краще було зіграти ${move.san}`;
    if (locale === 'en') return `whereas ${move.san} was stronger`;
    if (locale === 'tok') return `taso tawa ${move.san} li pona mute`;
    return `а лучше было сыграть ${move.san}`;
  } catch {
    return fallback;
  }
}

function describePositiveMove(
  fenBefore: string,
  playedMove: MoveRecord,
  classification: CoachClassification,
  locale: Locale
): string {
  if (classification === 'brilliant') {
    if (locale === 'uk') {
      return `Блискуча жертва! Ходом ${playedMove.san} ти створюєш нищівну тактику й перехоплюєш партію.`;
    }
    if (locale === 'en') {
      return `Brilliant sacrifice! ${playedMove.san} unleashes decisive tactics and turns the game in your favor.`;
    }
    if (locale === 'tok') {
      return `tawa pona nasa a! sina pana e ijo tawa wawa suli kepeken ${playedMove.san}.`;
    }
    return `Блестящая жертва! Ходом ${playedMove.san} ты создаёшь сокрушительную тактику и перехватываешь партию.`;
  }

  if (playedMove.san.includes('#')) {
    if (locale === 'uk') return 'Вирішальний матовий удар — партію завершено.';
    if (locale === 'en') return 'Decisive checkmate strike — game over.';
    if (locale === 'tok') return 'utala pini anpa — musi li pini pona.';
    return 'Решающий матовый удар — партия завершена.';
  }

  const acc = PIECE_ACC[locale];
  const nom = PIECE_NOM[locale];

  try {
    const chess = new Chess(fenBefore);
    const m = parseAndPlayUci(chess, playedMove.uci);
    if (!m) {
      if (locale === 'uk') {
        return classification === 'great'
          ? 'Сильний тактичний хід, що змінює позицію на твою користь.'
          : 'Точний хід за оцінкою рушія.';
      }
      if (locale === 'en') {
        return classification === 'great'
          ? 'Strong tactical strike shifting the position in your favor.'
          : 'Accurate move according to Stockfish.';
      }
      if (locale === 'tok') {
        return classification === 'great'
          ? 'tawa utala wawa ni li pona mute tawa sina.'
          : 'ilo Stockfish li toki e ni: tawa ni li pona.';
      }
      return classification === 'great'
        ? 'Сильный тактический ход, меняющий позицию в твою пользу.'
        : 'Точный ход по оценке движка.';
    }

    if (m.flags.includes('k') || m.flags.includes('q')) {
      if (locale === 'uk') return 'Король відходить у безпеку, а тура включається в гру.';
      if (locale === 'en') return 'Brings the king to safety and activates the rook.';
      if (locale === 'tok') return 'jan lawa li tawa ma awen, tomo awen li open pali.';
      return 'Король уходит в безопасность, а ладья включается в игру.';
    }

    if (m.promotion) {
      if (locale === 'uk') return 'Перетворення пішака дає вирішальну матеріальну перевагу.';
      if (locale === 'en') return 'Pawn promotion secures a decisive material edge.';
      if (locale === 'tok') return 'jan lili li kama suli li pana e wawa suli.';
      return 'Превращение пешки даёт решающий материальный перевес.';
    }

    if (m.captured) {
      if (classification === 'great') {
        if (locale === 'uk') return `Чудовий розрахунок — ти вигідно забираєш ${acc[m.captured]} на ${m.to}.`;
        if (locale === 'en') return `Great calculation — winning the ${acc[m.captured]} on ${m.to}.`;
        if (locale === 'tok') return `sona wawa! sina jo e ${acc[m.captured]} lon ma ${m.to}.`;
        return `Отличный расчёт — ты выгодно забираешь ${acc[m.captured]} на ${m.to}.`;
      }
      if (locale === 'uk') return `Точне взяття ${acc[m.captured]} на ${m.to}.`;
      if (locale === 'en') return `Clean capture of the ${acc[m.captured]} on ${m.to}.`;
      if (locale === 'tok') return `sina jo pona e ${acc[m.captured]} lon ma ${m.to}.`;
      return `Точное взятие ${acc[m.captured]} на ${m.to}.`;
    }

    if (m.san.includes('+')) {
      if (locale === 'uk') return 'Точний шах із захопленням ініціативи.';
      if (locale === 'en') return 'Accurate check seizing the initiative.';
      if (locale === 'tok') return 'utala pona tawa jan lawa.';
      return 'Точный шах с захватом инициативы.';
    }

    const homeRank = m.color === 'w' ? '1' : '8';
    if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === homeRank) {
      if (locale === 'uk') return `Гарний розвиток: ${nom[m.piece]} виходить на активну позицію ${m.to}.`;
      if (locale === 'en') return `Good development: ${nom[m.piece]} enters an active square on ${m.to}.`;
      if (locale === 'tok') return `tawa pona: ${nom[m.piece]} li kama lon ma wawa ${m.to}.`;
      return `Хорошее развитие: ${nom[m.piece]} выходит на активную позицию ${m.to}.`;
    }

    if (m.piece === 'p' && CENTRAL_SQUARES.has(m.to)) {
      if (locale === 'uk') return `Грамотна боротьба за центр ходом ${m.san}.`;
      if (locale === 'en') return `Solid fight for the center with ${m.san}.`;
      if (locale === 'tok') return `tawa ${m.san} li alasa e insa supa.`;
      return `Грамотная борьба за центр ходом ${m.san}.`;
    }
  } catch {
    // Fall through to generic praise
  }

  if (locale === 'uk') {
    if (classification === 'great') return 'Чудовий хід! Знайдено найсильнішу ідею в гострій позиції.';
    if (classification === 'best') return 'Найкращий хід за оцінкою Stockfish.';
    if (classification === 'excellent') return 'Сильний хід, позиція залишається міцною.';
    return 'Добрий, надійний хід.';
  }
  if (locale === 'en') {
    if (classification === 'great') return 'Great move! You found the strongest idea in a sharp position.';
    if (classification === 'best') return 'Best move according to Stockfish.';
    if (classification === 'excellent') return 'Excellent move keeping the position solid.';
    return 'Good, reliable move.';
  }
  if (locale === 'tok') {
    if (classification === 'great') return 'tawa wawa a! sina lukin e nasin nanpa wan.';
    if (classification === 'best') return 'tawa pona nanpa wan lon lukin pi ilo Stockfish.';
    if (classification === 'excellent') return 'tawa pona suli, ma sina li awen kiwen.';
    return 'tawa pona.';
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
  locale?: Locale;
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
    locale = 'ru',
  } = params;

  if (
    classification === 'brilliant' ||
    classification === 'great' ||
    classification === 'best' ||
    classification === 'excellent' ||
    classification === 'good'
  ) {
    return describePositiveMove(fenBefore, playedMove, classification, locale);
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
    bestMoveSan,
    locale
  );

  const acc = PIECE_ACC[locale];
  const nom = PIECE_NOM[locale];
  let problemClause: string;

  if (finding.kind === 'walked_into_mate') {
    if (locale === 'uk') {
      const mateSuffix = finding.mateIn ? ` за ${finding.mateIn} хід(ходи)` : '';
      problemClause = finding.refutationSan
        ? `Небезпечний хід — ти потрапляєш під мат${mateSuffix} після ${finding.refutationSan}`
        : `Ти потрапляєш під форсований мат${mateSuffix}`;
    } else if (locale === 'en') {
      const mateSuffix = finding.mateIn ? ` in ${finding.mateIn}` : '';
      problemClause = finding.refutationSan
        ? `Dangerous move — walks into checkmate${mateSuffix} after ${finding.refutationSan}`
        : `Allows forced checkmate${mateSuffix}`;
    } else if (locale === 'tok') {
      problemClause = finding.refutationSan
        ? `tawa ike mute — tawa ${finding.refutationSan} li pini anpa e sina`
        : 'tawa ni li pana e pini anpa tawa jan ante';
    } else {
      const mateSuffix = finding.mateIn ? ` в ${finding.mateIn} ход.` : '';
      problemClause = finding.refutationSan
        ? `Опасный ход — ты попадаешь под мат${mateSuffix} после ${finding.refutationSan}`
        : `Ты попадаешь под форсированный мат${mateSuffix}`;
    }
  } else if (missedOwnMate) {
    if (locale === 'uk') problemClause = 'Втрачено форсований мат';
    else if (locale === 'en') problemClause = 'Missed a forced checkmate';
    else if (locale === 'tok') problemClause = 'sina lukin ala e pini anpa pi tenpo ni';
    else problemClause = 'Упущен форсированный мат';
  } else if (finding.kind === 'hung_moved_piece' && finding.lostPiece) {
    if (locale === 'uk') {
      problemClause = finding.refutationSan
        ? `Ти підставив ${acc[finding.lostPiece]} на ${finding.lostSquare} під бій (${finding.refutationSan})`
        : `Ти підставив ${acc[finding.lostPiece]} на ${finding.lostSquare} під бій`;
    } else if (locale === 'en') {
      problemClause = finding.refutationSan
        ? `You hung your ${acc[finding.lostPiece]} on ${finding.lostSquare} (${finding.refutationSan})`
        : `You left your ${acc[finding.lostPiece]} undefended on ${finding.lostSquare}`;
    } else if (locale === 'tok') {
      problemClause = finding.refutationSan
        ? `sina pana e ${acc[finding.lostPiece]} lon ma ${finding.lostSquare} tawa utala (${finding.refutationSan})`
        : `sina pana e ${acc[finding.lostPiece]} lon ma ${finding.lostSquare}`;
    } else {
      problemClause = finding.refutationSan
        ? `Ты подставил ${acc[finding.lostPiece]} на ${finding.lostSquare} под бой (${finding.refutationSan})`
        : `Ты подставил ${acc[finding.lostPiece]} на ${finding.lostSquare} под бой`;
    }
  } else if (finding.kind === 'hung_other_piece' && finding.lostPiece) {
    if (locale === 'uk') {
      problemClause = finding.refutationSan
        ? `Ти зівав ${acc[finding.lostPiece]} на ${finding.lostSquare} — суперник забирає (${finding.refutationSan})`
        : `Ти зівав ${acc[finding.lostPiece]} на ${finding.lostSquare}`;
    } else if (locale === 'en') {
      problemClause = finding.refutationSan
        ? `You blundered your ${acc[finding.lostPiece]} on ${finding.lostSquare} (${finding.refutationSan})`
        : `You left your ${acc[finding.lostPiece]} hanging on ${finding.lostSquare}`;
    } else if (locale === 'tok') {
      problemClause = finding.refutationSan
        ? `sina lukin ala e ${acc[finding.lostPiece]} lon ma ${finding.lostSquare} (${finding.refutationSan})`
        : `sina weka e ${acc[finding.lostPiece]} lon ma ${finding.lostSquare}`;
    } else {
      problemClause = finding.refutationSan
        ? `Ты зевнул ${acc[finding.lostPiece]} на ${finding.lostSquare} — соперник забирает (${finding.refutationSan})`
        : `Ты зевнул ${acc[finding.lostPiece]} на ${finding.lostSquare}`;
    }
  } else if (finding.kind === 'tactical_loss' && finding.lostPiece) {
    if (locale === 'uk') {
      problemClause = finding.refutationSan
        ? `Тактичний прорахунок: після ${finding.refutationSan} втрачається ${nom[finding.lostPiece]} на ${finding.lostSquare}`
        : `Тактичний прорахунок — у найближчі ходи втрачається ${nom[finding.lostPiece]}`;
    } else if (locale === 'en') {
      problemClause = finding.refutationSan
        ? `Tactical slip: after ${finding.refutationSan} your ${nom[finding.lostPiece]} on ${finding.lostSquare} is lost`
        : `Tactical slip that loses your ${nom[finding.lostPiece]}`;
    } else if (locale === 'tok') {
      problemClause = finding.refutationSan
        ? `pakala lili: tawa ${finding.refutationSan} li weka e ${nom[finding.lostPiece]} lon ma ${finding.lostSquare}`
        : `pakala pi tawa kama li weka e ${nom[finding.lostPiece]}`;
    } else {
      problemClause = finding.refutationSan
        ? `Тактический просчёт: после ${finding.refutationSan} теряется ${nom[finding.lostPiece]} на ${finding.lostSquare}`
        : `Тактический просчёт — в ближайшие ходы теряется ${nom[finding.lostPiece]}`;
    }
  } else if (finding.kind === 'check_pressure' && finding.refutationSan) {
    if (locale === 'uk') {
      problemClause = `Хід послаблює короля й дозволяє супернику перехопити атаку шахом ${finding.refutationSan}`;
    } else if (locale === 'en') {
      problemClause = `Weakens king safety and lets the opponent seize the attack with ${finding.refutationSan}`;
    } else if (locale === 'tok') {
      problemClause = `tawa ni li lili e awen pi jan lawa, jan ante li ken utala kepeken ${finding.refutationSan}`;
    } else {
      problemClause = `Ход ослабляет короля и позволяет сопернику перехватить атаку шахом ${finding.refutationSan}`;
    }
  } else {
    let prefix: string;
    if (locale === 'uk') {
      prefix =
        classification === 'blunder'
          ? 'Груба помилка: оцінка різко погіршується'
          : classification === 'mistake'
            ? 'Помилка — втрачається важливий темп або перевага'
            : 'Неточність, що дозволяє супернику зрівняти гру';
      problemClause = finding.refutationSan
        ? `${prefix} (сильніша відповідь ${finding.refutationSan})`
        : prefix;
    } else if (locale === 'en') {
      prefix =
        classification === 'blunder'
          ? 'Major blunder: the evaluation drops sharply'
          : classification === 'mistake'
            ? 'Mistake that loses important tempo or advantage'
            : 'Inaccuracy allowing the opponent to equalize';
      problemClause = finding.refutationSan
        ? `${prefix} (${finding.refutationSan} is strong)`
        : prefix;
    } else if (locale === 'tok') {
      prefix =
        classification === 'blunder'
          ? 'pakala suli: wawa sina li anpa mute'
          : classification === 'mistake'
            ? 'pakala: sina weka e wawa lili'
            : 'ike lili lon supa';
      problemClause = finding.refutationSan
        ? `${prefix} (tawa ${finding.refutationSan} li wawa)`
        : prefix;
    } else {
      prefix =
        classification === 'blunder'
          ? 'Грубая ошибка: оценка резко ухудшается'
          : classification === 'mistake'
            ? 'Ошибка — теряется важный темп или преимущество'
            : 'Неточность, позволяющая сопернику уравнять или перехватить инициативу';
      problemClause = finding.refutationSan
        ? `${prefix} (сильнее ответ ${finding.refutationSan})`
        : prefix;
    }
  }

  if (altClause) {
    return `${problemClause}, ${altClause}.`;
  }
  return `${problemClause}.`;
}
