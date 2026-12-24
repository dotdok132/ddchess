import { Chess, type Square } from 'chess.js';
import type { GameStatusInfo, MoveRecord, PieceType } from '../game/types';
import type { BotProfile } from './bots';
import { scoreToComparableCp, type BotSearchConfig } from './eloConfig';
import type { ParsedInfoLine } from './uciParser';

export type BotBattleSpeed = 'slow' | 'normal' | 'fast';

export type BotReactionEvent =
  | 'opening'
  | 'botCapture'
  | 'botLostMajor'
  | 'botCheck'
  | 'playerCheck'
  | 'botCastle'
  | 'promotion'
  | 'win'
  | 'loss'
  | 'draw';

export interface BotPersonality {
  styleName: string;
  traits: string[];
  maxStyleCpLoss: number;
  aggression: number;
  captureBias: number;
  castleBias: number;
  advanceBias: number;
  endgameTradeBias: number;
  pieceBias: Partial<Record<PieceType, number>>;
  openingBookWhite: string[];
  openingBookBlack: Record<string, string[]>;
  openingChance: number;
  thinkPaceMs: number;
  reactions: Record<BotReactionEvent, string[]>;
}

const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

function sqCoords(sq: Square): [number, number] {
  return [sq.charCodeAt(0) - 97, Number(sq[1]) - 1];
}

function chebyshevDist(a: [number, number], b: [number, number]): number {
  return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
}

function pickRandom<T>(items: readonly T[], rng: () => number): T | null {
  if (items.length === 0) return null;
  const idx = Math.floor(rng() * items.length);
  return items[Math.min(items.length - 1, Math.max(0, idx))];
}

const BOT_PERSONALITIES: Record<string, BotPersonality> = {
  ant: {
    styleName: 'Пешечный марафон',
    traits: ['Любит пешки', 'Хаотичный'],
    maxStyleCpLoss: 240,
    aggression: 25,
    captureBias: 35,
    castleBias: 0,
    advanceBias: 85,
    endgameTradeBias: 0,
    pieceBias: { p: 115 },
    openingBookWhite: ['a2a4', 'h2h4', 'b2b4', 'g2g4', 'c2c4'],
    openingBookBlack: {
      e2e4: ['a7a5', 'h7h5', 'c7c6'],
      d2d4: ['a7a5', 'b7b5', 'f7f5'],
      '*': ['a7a5', 'h7h5', 'b7b5'],
    },
    openingChance: 0.9,
    thinkPaceMs: 280,
    reactions: {
      opening: [
        'Потащил первую пешку в муравейник!',
        'Все пешки вперёд, остальное как-нибудь само!',
      ],
      botCapture: [
        'О, добыча! Несу в кладовку!',
        'Хрум! Вкусная фигура попалась!',
      ],
      botLostMajor: [
        'Ой, уронил тяжёлую фигуру… но пешки ещё целы!',
        'Ничего, у меня в запасе ещё восемь пешек!',
      ],
      botCheck: ['Кусь за короля!', 'Смотри, моя пешка или фигура добежала!'],
      playerCheck: ['Ай! Куда королю убегать?!', 'Тревога в муравейнике!'],
      botCastle: ['Залез в домик-муравейник!'],
      promotion: ['Дотащил до 8-й горизонтали! Теперь это огромный ферзь!'],
      win: ['Даже король не удержался перед муравьём!'],
      loss: ['Ты сильнее… но я почти дотащил ту пешку!'],
      draw: ['Ничья! Устали оба таскать фигуры.'],
    },
  },

  frog: {
    styleName: 'Прыжки конями',
    traits: ['Прыгает конями', 'Безбашенный'],
    maxStyleCpLoss: 210,
    aggression: 40,
    captureBias: 30,
    castleBias: 10,
    advanceBias: 35,
    endgameTradeBias: 0,
    pieceBias: { n: 135 },
    openingBookWhite: ['g1f3', 'b1c3', 'g1h3', 'b1a3'],
    openingBookBlack: {
      e2e4: ['g8f6', 'b8c6', 'g8h6'],
      d2d4: ['g8f6', 'b8c6'],
      '*': ['g8f6', 'b8c6'],
    },
    openingChance: 0.92,
    thinkPaceMs: 300,
    reactions: {
      opening: ['Ква! Сейчас мои кони как попрыгают!', 'Прыг-скок по диагоналям… ой, буквой Г!'],
      botCapture: ['Ква-ха-ха! Слизал фигуру с доски!', 'Ам! Добыча поймана!'],
      botLostMajor: ['Ква?! Отдал важную фигуру за красивую позу!', 'Плюх в болото… ладно, играем дальше!'],
      botCheck: ['Ква! Прыжок прямо на короля!', 'Шах! Береги корону!'],
      playerCheck: ['Ква-а! Мой король чуть не свалился с кувшинки!'],
      botCastle: ['Прыг в домик на рокировку!'],
      promotion: ['Королевская лягушка превращается в ферзя! Ква!'],
      win: ['Ква-победа! Кони допрыгали до мата!'],
      loss: ['Ква… ладно, ты поймал меня в сачок!'],
      draw: ['Болотная ничья — квакаем вничью!'],
    },
  },

  martin: {
    styleName: 'Дружелюбная классика',
    traits: ['Простой стиль', 'Часто зевает'],
    maxStyleCpLoss: 175,
    aggression: 15,
    captureBias: 20,
    castleBias: 40,
    advanceBias: 10,
    endgameTradeBias: 15,
    pieceBias: { p: 15, b: 15 },
    openingBookWhite: ['e2e4', 'd2d4', 'c2c4'],
    openingBookBlack: {
      e2e4: ['e7e5', 'c7c5'],
      d2d4: ['d7d5', 'g8f6'],
      '*': ['e7e5', 'd7d5'],
    },
    openingChance: 0.78,
    thinkPaceMs: 360,
    reactions: {
      opening: ['Привет! Сыграем спокойную партию для разминки.', 'Начнём по классике — в центр!'],
      botCapture: ['Ого, эту фигуру я забираю с радостью!', 'Смотри-ка, получилось съесть!'],
      botLostMajor: ['Ой-ой, кажется, я зевнул… ну ничего, бывало и хуже!', 'Хороший ход! Опять не туда посмотрел.'],
      botCheck: ['О, шах! Случайно, но приятно.', 'Аккуратнее, я тут шах поставил!'],
      playerCheck: ['Ох, шах! Сейчас найду, куда спрятаться.'],
      botCastle: ['Уберу короля в безопасность — так спокойнее.'],
      promotion: ['Дошла пешка! Ура, новый ферзь!'],
      win: ['Вот это да! Сегодня Мартин в ударе!'],
      loss: ['Отличная игра! Ты меня уверенно переиграл.'],
      draw: ['Ничья — отличная партия с обеих сторон!'],
    },
  },

  cat: {
    styleName: 'Случайные наскоки',
    traits: ['Острые вилки', 'Непредсказуемый'],
    maxStyleCpLoss: 145,
    aggression: 55,
    captureBias: 55,
    castleBias: 15,
    advanceBias: 40,
    endgameTradeBias: 0,
    pieceBias: { n: 55, q: 55 },
    openingBookWhite: ['b2b3', 'g2g3', 'f2f4', 'e2e4'],
    openingBookBlack: {
      e2e4: ['b7b6', 'g7g6', 'c7c5'],
      d2d4: ['g8f6', 'b7b6', 'f7f5'],
      '*': ['g8f6', 'b7b6'],
    },
    openingChance: 0.8,
    thinkPaceMs: 260,
    reactions: {
      opening: ['Мяу! Наступил лапой на край клавиатуры…', 'Царап-царап! Погнали!'],
      botCapture: ['Цап! Это теперь моя игрушка!', 'Шлёп лапой — и фигуры нет!'],
      botLostMajor: ['Шшш! Ты зачем мою любимую фигуру забрал?!', 'Фыр! Я просто отвлёкся на бантик.'],
      botCheck: ['Кусь! Королю пора двигаться!', 'Мрр… смотри, какая хитрая лапа!'],
      playerCheck: ['МЯУ! Убери шахи от моего кота!'],
      botCastle: ['Свернулся клубочком на краю доски.'],
      promotion: ['Ферзь с когтями! Осторожно!'],
      win: ['Мур-мур! Кот на клавиатуре снова затащил!'],
      loss: ['Ладно… пойду спать прямо на доске.'],
      draw: ['Ничья! Оба устали бегать за пешками.'],
    },
  },

  hacker: {
    styleName: 'Гамбитные скрипты',
    traits: ['Гамбиты', 'Острая тактика'],
    maxStyleCpLoss: 85,
    aggression: 70,
    captureBias: 45,
    castleBias: 20,
    advanceBias: 45,
    endgameTradeBias: 10,
    pieceBias: { q: 25, b: 25, n: 20 },
    openingBookWhite: ['e2e4', 'f2f4', 'b1c3', 'd2d4'],
    openingBookBlack: {
      e2e4: ['c7c5', 'd7d5', 'e7e6'],
      d2d4: ['c7c5', 'f7f5', 'g8f6'],
      '*': ['c7c5', 'g8f6'],
    },
    openingChance: 0.85,
    thinkPaceMs: 310,
    reactions: {
      opening: ['Подгружаю гамбитный эксплойт…', 'Открываю острый скрипт на первые ходы.'],
      botCapture: ['Патч установлен: фигура удалена из памяти.', 'Брутфорс сработал, забираю материал.'],
      botLostMajor: ['Stack overflow! Моя тактика только что упала…', 'Похоже, в моём скрипте баг.'],
      botCheck: ['Ping короля: обнаружена уязвимость!', 'Шах! Закрывай порт!'],
      playerCheck: ['Предупреждение: входящий шах! Ищу обход…'],
      botCastle: ['Включил фаервол вокруг короля.'],
      promotion: ['Root-права получены: пешка стала ферзём!'],
      win: ['Система взломана. Мат!'],
      loss: ['Ты обошёл мой дебютный эксплойт. Респект.'],
      draw: ['Deadlock — ничья по протоколу.'],
    },
  },

  grandpa: {
    styleName: 'Парковая школа',
    traits: ['Ловушки', 'Крепкий позиционщик'],
    maxStyleCpLoss: 55,
    aggression: 30,
    captureBias: 25,
    castleBias: 55,
    advanceBias: 15,
    endgameTradeBias: 35,
    pieceBias: { b: 20, r: 20, n: 20 },
    openingBookWhite: ['d2d4', 'c2c4', 'g1f3'],
    openingBookBlack: {
      e2e4: ['c7c6', 'e7e6', 'e7e5'],
      d2d4: ['d7d5', 'g8f6'],
      '*': ['d7d5', 'c7c6'],
    },
    openingChance: 0.85,
    thinkPaceMs: 520,
    reactions: {
      opening: ['Садись, внучок, сейчас поставим старую парковую схему.', 'Не торопись, шахматы суеты не любят.'],
      botCapture: ['А вот и ловушка захлопнулась, милок!', 'Заберу-ка я это добро по-стариковски.'],
      botLostMajor: ['Эк ты ловко! Придётся очки поправить…', 'Проглядел, старый стал… но погоди ещё!'],
      botCheck: ['Опаньки! Шах тебе на лавочке!', 'Смотри в оба, внучок — шах!'],
      playerCheck: ['Хитрый какой! Ладно, отойдём королём.'],
      botCastle: ['Короля за пазуху, ладью в работу.'],
      promotion: ['Вот и дошла пехота до пенсии — стала ферзём!'],
      win: ['Сорок лет в парке даром не прошли!'],
      loss: ['Молодец, внучок! Крепко сыграл, жму руку.'],
      draw: ['Боевая ничья — достойно на скамейке сыграли.'],
    },
  },

  tal: {
    styleName: 'Ураганные жертвы',
    traits: ['Атака на короля', 'Жертвы и шахи'],
    maxStyleCpLoss: 65,
    aggression: 95,
    captureBias: 55,
    castleBias: 20,
    advanceBias: 55,
    endgameTradeBias: -25,
    pieceBias: { q: 40, n: 28, b: 28 },
    openingBookWhite: ['e2e4', 'f2f4', 'c2c4'],
    openingBookBlack: {
      e2e4: ['c7c5', 'g8f6', 'e7e5'],
      d2d4: ['g8f6', 'c7c5'],
      '*': ['c7c5', 'g8f6'],
    },
    openingChance: 0.85,
    thinkPaceMs: 360,
    reactions: {
      opening: ['Заведу-ка я тебя в тёмный лес, где 2×2=5!', 'Осложнения начинаются прямо с дебюта!'],
      botCapture: ['Вырубаю защиту на королевском фланге!', 'Острые размены только разжигают атаку!'],
      botLostMajor: ['Материал? На доске важнее инициатива и темпы!', 'Пусть лишняя фигура радует тебя, пока есть время.'],
      botCheck: ['Шах! Все фигуры уже летят к твоему королю!', 'Огонь по королю! Считай варианты!'],
      playerCheck: ['Острая контратака — вот это настоящие шахматы!'],
      botCastle: ['Спрятал короля — теперь вся армия в атаку!'],
      promotion: ['Вторая королева на доске! Штурм продолжается!'],
      win: ['Магия комбинации! Тёмный лес оказался непроходим.'],
      loss: ['Ты выдержал мой штурм и погасил тактику. Браво!'],
      draw: ['Безумная партия завершилась миром!'],
    },
  },

  fischer: {
    styleName: 'Геометрия и 1. e4',
    traits: ['Играет 1. e4', 'Слоны и точность'],
    maxStyleCpLoss: 25,
    aggression: 42,
    captureBias: 20,
    castleBias: 38,
    advanceBias: 20,
    endgameTradeBias: 20,
    pieceBias: { b: 32, r: 15 },
    openingBookWhite: ['e2e4'],
    openingBookBlack: {
      e2e4: ['c7c5'],
      d2d4: ['g8f6'],
      '*': ['g8f6', 'c7c5'],
    },
    openingChance: 0.95,
    thinkPaceMs: 390,
    reactions: {
      opening: ['1. e4 — проверено временем.', 'Ясная геометрия с первого хода.'],
      botCapture: ['Чистый расчёт: забираю без компенсации.', 'Точный удар в центре.'],
      botLostMajor: ['Это было неточно с моей стороны… признаю.', 'Исключительный тактический ресурс.'],
      botCheck: ['Шах. Форсированная линия.', 'Точность решает: шах!'],
      playerCheck: ['Интересный ресурс. Проверяем точный ответ.'],
      botCastle: ['Закончили развитие, соединяем ладьи.'],
      promotion: ['Пешка-кандидат завершила маршрут.'],
      win: ['Никакой суеты — только точные ходы.'],
      loss: ['Ты переиграл меня в чистом расчёте.'],
      draw: ['Позиция полностью исчерпана — точная ничья.'],
    },
  },

  nakamura: {
    styleName: 'Молниеносный блиц',
    traits: ['Быстрый темп', 'Острая тактика'],
    maxStyleCpLoss: 25,
    aggression: 58,
    captureBias: 35,
    castleBias: 30,
    advanceBias: 30,
    endgameTradeBias: 15,
    pieceBias: { n: 22, q: 20 },
    openingBookWhite: ['g1f3', 'b2b3', 'e2e4', 'c2c4'],
    openingBookBlack: {
      e2e4: ['c7c5', 'g7g6', 'e7e5'],
      d2d4: ['g8f6', 'g7g6'],
      '*': ['g8f6', 'g7g6'],
    },
    openingChance: 0.85,
    thinkPaceMs: 210,
    reactions: {
      opening: ['Принято, погнали в пулю! Можешь двигаться быстрее?', 'Ставим нестандартную схему и давим на время!'],
      botCapture: ['Бам! Премув зашёл идеально!', 'Окей-окей, просто забираем бесплатно.'],
      botLostMajor: ['Чат, ну как я это зевнул?! Откатываемся…', 'Упс, слишком быстрый клик.'],
      botCheck: ['Шах! Быстрее думай, я уже на 5 ходов дальше!', 'Острая тактика прямо с ходу!'],
      playerCheck: ['Хорошо-хорошо, отходим мгновенно.'],
      botCastle: ['Рокировка за доли секунды.'],
      promotion: ['Новый ферзь! Закрываем партию на скорости.'],
      win: ['Легко! На скорости меня не поймать.'],
      loss: ['Окей, чат, это была чистая игра с твоей стороны!'],
      draw: ['Ничья на блице — давай сразу реванш!'],
    },
  },

  magnus: {
    styleName: 'Эндшпильный удав',
    traits: ['Давит эндшпиль', 'Размены в плюсе'],
    maxStyleCpLoss: 18,
    aggression: 25,
    captureBias: 20,
    castleBias: 35,
    advanceBias: 18,
    endgameTradeBias: 55,
    pieceBias: { r: 22, p: 15 },
    openingBookWhite: ['d2d4', 'c2c4', 'e2e4', 'g1f3'],
    openingBookBlack: {
      e2e4: ['e7e5', 'c7c5', 'c7c6'],
      d2d4: ['g8f6', 'd7d5'],
      '*': ['g8f6', 'e7e5'],
    },
    openingChance: 0.82,
    thinkPaceMs: 440,
    reactions: {
      opening: ['Не обязательно сразу побеждать в дебюте — просто получим игру.', 'Скромный ход, проверим твоё терпение.'],
      botCapture: ['Потихоньку упрощаем позицию в мою пользу.', 'Забираю микроплюс и переводим в технику.'],
      botLostMajor: ['Неприятно… придётся выкручиваться в защите.', 'Сильный ресурс, недооценил этот момент.'],
      botCheck: ['Аккуратный шах, чтобы ухудшить твою координацию.', 'Небольшой шажок к технической победе.'],
      playerCheck: ['Без паники — король всё равно ближе к центру.'],
      botCastle: ['Король в порядке, дальше будем понемногу давить.'],
      promotion: ['Вот к чему вела вся эта эндшпильная работа.'],
      win: ['Говорил же: равный эндшпиль — отличный шанс для меня.'],
      loss: ['Мощнейшая игра! Сегодня ты переиграл даже меня.'],
      draw: ['Упорная защита, ничья вполне закономерна.'],
    },
  },

  'stockfish-max': {
    styleName: 'Чистый расчёт',
    traits: ['Макс. точность', 'Без компромиссов'],
    maxStyleCpLoss: 0,
    aggression: 0,
    captureBias: 0,
    castleBias: 0,
    advanceBias: 0,
    endgameTradeBias: 0,
    pieceBias: {},
    openingBookWhite: [],
    openingBookBlack: {},
    openingChance: 0,
    thinkPaceMs: 350,
    reactions: {
      opening: ['Инициализация дерева поиска. Оценка близка к 0.00.'],
      botCapture: ['Оценка возросла. Материал зафиксирован.'],
      botLostMajor: ['Обнаружена редкая контратакующая линия соперника.'],
      botCheck: ['Форсированный шах в главной линии.'],
      playerCheck: ['Проверка ветвления после шаха.'],
      botCastle: ['Безопасность короля оптимизирована.'],
      promotion: ['Превращение пешки. Решающий перевес.'],
      win: ['Мат найден. Партия завершена.'],
      loss: ['Аномалия: обнаружена более сильная последовательность соперника.'],
      draw: ['Оценка 0.00. Вынужденная ничья.'],
    },
  },

  custom: {
    styleName: 'Настраиваемый баланс',
    traits: ['Сбалансированный', 'Точный Эло'],
    maxStyleCpLoss: 20,
    aggression: 20,
    captureBias: 15,
    castleBias: 25,
    advanceBias: 10,
    endgameTradeBias: 15,
    pieceBias: {},
    openingBookWhite: ['e2e4', 'd2d4', 'c2c4'],
    openingBookBlack: {
      e2e4: ['e7e5', 'c7c5'],
      d2d4: ['d7d5', 'g8f6'],
      '*': ['e7e5', 'd7d5'],
    },
    openingChance: 0.4,
    thinkPaceMs: 340,
    reactions: {
      opening: ['Параметры рейтинга выставлены. Удачи за доской!'],
      botCapture: ['Удачный тактический размен.'],
      botLostMajor: ['Хорошая комбинация — забираешь преимущество!'],
      botCheck: ['Шах!'],
      playerCheck: ['Точный шах, ищем защиту.'],
      botCastle: ['Укрепляю позицию короля.'],
      promotion: ['Пешка превращается в ферзя!'],
      win: ['Мат! Сыграем ещё на новом рейтинге?'],
      loss: ['Отличная победа! Пора поднимать рейтинг бота.'],
      draw: ['Равная борьба — ничья.'],
    },
  },
};

export function getBotPersonality(botId: string): BotPersonality {
  return BOT_PERSONALITIES[botId] ?? BOT_PERSONALITIES.custom;
}

export function pickPersonalityOpeningMove(
  fen: string,
  ply: number,
  lastMoveUci: string | null,
  personality: BotPersonality,
  rng: () => number = Math.random
): string | null {
  if (personality.openingChance <= 0 || ply > 1) return null;
  if (rng() > personality.openingChance) return null;

  const chess = new Chess(fen);
  const legalUcis = new Set(
    chess.moves({ verbose: true }).map((m) => `${m.from}${m.to}${m.promotion ?? ''}`)
  );

  let pool: string[] = [];
  if (ply === 0 && chess.turn() === 'w') {
    pool = personality.openingBookWhite.filter((u) => legalUcis.has(u));
  } else if (ply === 1 && chess.turn() === 'b') {
    const specific =
      lastMoveUci && personality.openingBookBlack[lastMoveUci]
        ? personality.openingBookBlack[lastMoveUci]
        : [];
    const fallback = personality.openingBookBlack['*'] ?? [];
    const combined = specific.length > 0 ? specific : fallback;
    pool = combined.filter((u) => legalUcis.has(u));
  }

  return pickRandom(pool, rng);
}

export function scoreMoveStyleBonus(
  fen: string,
  uciMove: string,
  personality: BotPersonality
): number {
  const chess = new Chess(fen);
  const verboseMoves = chess.moves({ verbose: true });
  const chosen = verboseMoves.find(
    (m) => `${m.from}${m.to}${m.promotion ?? ''}` === uciMove
  );
  if (!chosen) return 0;

  const board = chess.board();
  const enemyColor = chosen.color === 'w' ? 'b' : 'w';
  let enemyKingCoords: [number, number] | null = null;
  let nonKingCount = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell) continue;
      if (cell.type !== 'k') {
        nonKingCount++;
      } else if (cell.color === enemyColor) {
        enemyKingCoords = [c, 7 - r];
      }
    }
  }

  let bonus = personality.pieceBias[chosen.piece] ?? 0;

  if (chosen.flags.includes('k') || chosen.flags.includes('q')) {
    bonus += personality.castleBias;
  }

  if (chosen.captured) {
    bonus += personality.captureBias;
    const isEqualOrUpTrade =
      PIECE_VALUES[chosen.captured] >= PIECE_VALUES[chosen.piece];
    if (personality.endgameTradeBias !== 0 && (nonKingCount <= 10 || isEqualOrUpTrade)) {
      bonus += personality.endgameTradeBias;
    }
  }

  const fromCoords = sqCoords(chosen.from);
  const toCoords = sqCoords(chosen.to);
  const rankDelta = (toCoords[1] - fromCoords[1]) * (chosen.color === 'w' ? 1 : -1);
  if (rankDelta > 0 && personality.advanceBias > 0) {
    bonus += Math.round((rankDelta / 3) * personality.advanceBias);
  }

  if (enemyKingCoords && personality.aggression > 0) {
    const distBefore = chebyshevDist(fromCoords, enemyKingCoords);
    const distAfter = chebyshevDist(toCoords, enemyKingCoords);
    if (distAfter < distBefore) {
      bonus += Math.round(
        ((distBefore - distAfter) / 4) * (personality.aggression * 0.45)
      );
    }
  }

  const after = new Chess(fen);
  after.move({
    from: chosen.from,
    to: chosen.to,
    promotion: chosen.promotion,
  });

  if (after.isCheckmate()) {
    bonus += 2000;
  } else if (after.inCheck()) {
    bonus += personality.aggression;
  }

  return bonus;
}

function getPreferredPieceTypes(personality: BotPersonality): PieceType[] {
  const entries = Object.entries(personality.pieceBias) as Array<[PieceType, number]>;
  return entries
    .filter(([, weight]) => weight > 30)
    .sort((a, b) => b[1] - a[1])
    .map(([piece]) => piece);
}

function isImmediateCheckmate(fen: string, uciMove: string): boolean {
  try {
    const chess = new Chess(fen);
    const from = uciMove.slice(0, 2);
    const to = uciMove.slice(2, 4);
    const promotion = uciMove.length > 4 ? uciMove[4] : undefined;
    const res = chess.move({ from, to, promotion });
    return Boolean(res && chess.isCheckmate());
  } catch {
    return false;
  }
}

export function selectStyledBotMove(
  fen: string,
  candidates: ParsedInfoLine[],
  legalUciMoves: string[],
  config: BotSearchConfig,
  personality: BotPersonality,
  rng: () => number = Math.random,
  engineBestMove?: string | null
): string {
  if (legalUciMoves.length === 0) {
    throw new Error('Cannot select bot move: no legal moves available');
  }

  // Deduplicate candidates by first PV move, keeping highest depth entry
  const byMove = new Map<string, ParsedInfoLine>();
  for (const item of candidates) {
    const move = item.pv[0];
    if (!move || !legalUciMoves.includes(move)) continue;
    const prev = byMove.get(move);
    if (!prev || item.depth >= prev.depth) {
      byMove.set(move, item);
    }
  }

  const unique = Array.from(byMove.values());
  if (unique.length === 0) {
    return legalUciMoves[0];
  }

  unique.sort((a, b) => scoreToComparableCp(b.score) - scoreToComparableCp(a.score));

  if (personality.maxStyleCpLoss === 0 || config.mode === 'full-strength') {
    return unique[0].pv[0];
  }

  const scored = unique.map((item) => {
    const move = item.pv[0];
    const cp = scoreToComparableCp(item.score);
    const styleBonus = scoreMoveStyleBonus(fen, move, personality);
    return {
      move,
      cp,
      styleBonus,
      effectiveScore: cp + styleBonus,
    };
  });

  const bestCp = scored[0].cp;

  if (config.mode === 'suboptimal-multipv') {
    const advantageScale =
      bestCp > 150 ? Math.min(1, (bestCp - 150) / 550) : 0;
    const mercyBoost = config.mercyFactor * advantageScale;
    const favPieces = getPreferredPieceTypes(personality);

    const pickFlavoredFromPool = (pool: string[]): string => {
      if (favPieces.length > 0 && rng() < 0.55) {
        const poolSet = new Set(pool);
        const chess = new Chess(fen);
        const favMoves = chess
          .moves({ verbose: true })
          .filter((m) => favPieces.includes(m.piece))
          .map((m) => `${m.from}${m.to}${m.promotion ?? ''}`)
          .filter((u) => poolSet.has(u));
        if (favMoves.length > 0) {
          return pickRandom(favMoves, rng) ?? pool[0];
        }
      }
      return pickRandom(pool, rng) ?? pool[0];
    };

    // Step A: careless / flavor blunder injection
    const effectiveBlunderChance = Math.min(
      0.65,
      config.randomBlunderChance + mercyBoost * 0.28
    );
    if (
      effectiveBlunderChance > 0 &&
      legalUciMoves.length > 1 &&
      rng() < effectiveBlunderChance
    ) {
      const nonBest = legalUciMoves.filter((m) => m !== scored[0].move);
      return pickFlavoredFromPool(nonBest.length > 0 ? nonBest : legalUciMoves);
    }

    // Step B: human-like oversight (non-top sloppy move)
    const effectiveOversightChance = Math.min(
      0.55,
      config.oversightChance + mercyBoost * 0.3
    );
    if (
      effectiveOversightChance > 0 &&
      legalUciMoves.length > 1 &&
      rng() < effectiveOversightChance
    ) {
      const topExcludeCount = config.elo < 700 ? 3 : config.elo < 1050 ? 2 : 1;
      const topSet = new Set(scored.slice(0, topExcludeCount).map((s) => s.move));
      const outsideTop = legalUciMoves.filter((m) => !topSet.has(m));
      if (outsideTop.length > 0) {
        return pickFlavoredFromPool(outsideTop);
      }
      if (scored.length > 1) {
        const weakerHalf = scored
          .slice(Math.max(1, Math.floor(scored.length / 2)))
          .map((s) => s.move);
        return pickFlavoredFromPool(weakerHalf);
      }
    }

    // Step C: missing sharp tactics / hanging captures / forced mates
    let pool = scored;
    if (pool.length > 1) {
      const isSharpTactic =
        (bestCp >= 5000 && pool[1].cp < 5000) || bestCp - pool[1].cp >= 160;
      if (isSharpTactic) {
        let effectiveMissChance = Math.min(
          0.8,
          config.missTacticChance + mercyBoost * 0.2
        );
        if (
          bestCp >= 5000 &&
          config.elo >= 850 &&
          isImmediateCheckmate(fen, pool[0].move)
        ) {
          effectiveMissChance *= 0.5;
        }
        if (effectiveMissChance > 0 && rng() < effectiveMissChance) {
          const nonTactic = pool.filter((s) => bestCp - s.cp > 80);
          if (nonTactic.length > 0) {
            pool = nonTactic;
          }
        }
      }
    }

    // Step D: softmax with cpScaleCap & mercy temperature
    if (pool.length > 1 && config.temperature > 0) {
      const effectiveTemp = config.temperature * (1 + mercyBoost * 0.9);
      const bestEffective = Math.max(...pool.map((s) => s.effectiveScore));
      const weights = pool.map((s) => {
        const delta = Math.max(-config.cpScaleCap, s.effectiveScore - bestEffective);
        return Math.exp(delta / Math.max(1, effectiveTemp));
      });

      const totalWeight = weights.reduce((acc, w) => acc + w, 0);
      if (Number.isFinite(totalWeight) && totalWeight > 0) {
        let threshold = rng() * totalWeight;
        for (let i = 0; i < pool.length; i++) {
          threshold -= weights[i];
          if (threshold <= 0) return pool[i].move;
        }
      }
    }

    return pool[0].move;
  }

  // uci-elo mode: respect Stockfish's UCI_LimitStrength decision when it picked a weakened move
  if (engineBestMove && legalUciMoves.includes(engineBestMove)) {
    const engineEntry = scored.find((s) => s.move === engineBestMove);
    if (!engineEntry) {
      return engineBestMove;
    }
    if (bestCp - engineEntry.cp > 15) {
      const stylePool = scored.filter(
        (s) =>
          s.cp <= engineEntry.cp + 15 &&
          engineEntry.cp - s.cp <= personality.maxStyleCpLoss
      );
      if (stylePool.length > 0) {
        stylePool.sort((a, b) => b.effectiveScore - a.effectiveScore);
        const topScore = stylePool[0].effectiveScore;
        const nearTop = stylePool.filter(
          (s) => topScore - s.effectiveScore <= 8
        );
        return (pickRandom(nearTop, rng) ?? stylePool[0]).move;
      }
      return engineBestMove;
    }
  }

  // uci-elo fallback / top move: never drop forced mates or exceed maxStyleCpLoss
  if (bestCp >= 5000) {
    return scored[0].move;
  }

  const withinBudget = scored.filter(
    (s) => bestCp - s.cp <= personality.maxStyleCpLoss
  );
  const pool = withinBudget.length > 0 ? withinBudget : [scored[0]];
  pool.sort((a, b) => b.effectiveScore - a.effectiveScore);

  const topScore = pool[0].effectiveScore;
  const nearTop = pool.filter((s) => topScore - s.effectiveScore <= 8);
  return (pickRandom(nearTop, rng) ?? pool[0]).move;
}

export function detectBotReactionEvent(
  move: MoveRecord,
  status: GameStatusInfo,
  moverIsBot: boolean,
  rng: () => number = Math.random
): BotReactionEvent | null {
  if (status.status === 'checkmate') {
    return moverIsBot ? 'win' : 'loss';
  }
  if (status.status !== 'playing') {
    return 'draw';
  }
  if (moverIsBot) {
    if (move.promotion) return 'promotion';
    if (status.inCheck) return 'botCheck';
    if (move.captured === 'q' || move.captured === 'r') return 'botCapture';
    if (move.captured && rng() < 0.55) return 'botCapture';
    if (move.san === 'O-O' || move.san === 'O-O-O') return 'botCastle';
    if (move.ply <= 2) return 'opening';
    return null;
  }
  if (status.inCheck) return 'playerCheck';
  if (move.captured === 'q' || move.captured === 'r') return 'botLostMajor';
  return null;
}

export function pickBotReaction(
  bot: BotProfile,
  move: MoveRecord,
  status: GameStatusInfo,
  moverIsBot: boolean,
  rng: () => number = Math.random
): string | null {
  const personality = getBotPersonality(bot.id);
  const event = detectBotReactionEvent(move, status, moverIsBot, rng);
  if (!event) return null;
  return pickRandom(personality.reactions[event], rng);
}
