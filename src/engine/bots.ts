import type { PieceType } from '../game/types';
import { clampElo, getEloDescription } from './eloConfig';

export type BotTierId = 'beginner' | 'casual' | 'club' | 'master';

export type BotAvatarId =
  | 'ant'
  | 'frog'
  | 'martin'
  | 'cat'
  | 'hacker'
  | 'grandpa'
  | 'tal'
  | 'fischer'
  | 'nakamura'
  | 'magnus'
  | 'engine'
  | 'custom';

export interface BotProfile {
  id: string;
  name: string;
  elo: number;
  tier: BotTierId;
  piece: PieceType;
  avatar: BotAvatarId;
  bio: string;
  quote: string;
  isCustom?: boolean;
}

export const BOT_TIERS: ReadonlyArray<{ id: BotTierId; label: string }> = [
  { id: 'beginner', label: 'Новички' },
  { id: 'casual', label: 'Любители' },
  { id: 'club', label: 'Клуб' },
  { id: 'master', label: 'Легенды и элита' },
];

export const FEATURED_BOT_IDS: readonly string[] = [
  'ant',
  'frog',
  'martin',
  'hacker',
  'magnus',
];

export const BOT_ROSTER: readonly BotProfile[] = [
  {
    id: 'ant',
    name: 'Муравей',
    elo: 300,
    tier: 'beginner',
    piece: 'p',
    avatar: 'ant',
    bio: 'Несёт первую попавшуюся пешку в муравейник. О правилах слышал краем уса.',
    quote: 'Эта пешка весит в 50 раз больше меня, но я её дотащу!',
  },
  {
    id: 'frog',
    name: 'Лягушка',
    elo: 500,
    tier: 'beginner',
    piece: 'n',
    avatar: 'frog',
    bio: 'Прыгает конями куда глаза глядят и квакает после каждой жертвы ферзя.',
    quote: 'Ква! Береги ферзя, я уже прыгаю на f7!',
  },
  {
    id: 'martin',
    name: 'Мартин',
    elo: 700,
    tier: 'beginner',
    piece: 'b',
    avatar: 'martin',
    bio: 'Легенда для разминки. Обожает отдавать фигуры за хорошее настроение.',
    quote: 'Привет! Я Мартин. Обещаю не обижаться, если обыграешь!',
  },
  {
    id: 'cat',
    name: 'Кот на клавиатуре',
    elo: 950,
    tier: 'casual',
    piece: 'n',
    avatar: 'cat',
    bio: 'Ходит лапами по доске, но иногда случайно ставит хитрую вилку.',
    quote: 'Мррр… ой, я случайно нажал лапой на ферзя.',
  },
  {
    id: 'hacker',
    name: 'Хакер',
    elo: 1250,
    tier: 'casual',
    piece: 'r',
    avatar: 'hacker',
    bio: 'Делает вид, что взломал дебютную книгу, но на тактике всё ещё палится.',
    quote: 'Подключаюсь к дебютной базе… стоп, я зевнул ладью?',
  },
  {
    id: 'grandpa',
    name: 'Дед во дворе',
    elo: 1550,
    tier: 'club',
    piece: 'b',
    avatar: 'grandpa',
    bio: 'Сорок лет играет в парке на лавочке. Безжалостно ловит на ловушки.',
    quote: 'Садись, внучок, сейчас покажу, как в парке играют.',
  },
  {
    id: 'tal',
    name: 'Михаил Таль',
    elo: 1900,
    tier: 'club',
    piece: 'q',
    avatar: 'tal',
    bio: 'Рижский волшебник: жертвует фигуры ради безумной атаки на короля.',
    quote: 'Нужно завести соперника в тёмный лес, где 2×2=5.',
  },
  {
    id: 'fischer',
    name: 'Бобби Фишер',
    elo: 2300,
    tier: 'master',
    piece: 'k',
    avatar: 'fischer',
    bio: 'Кристальная ясность, идеальная геометрия доски и безжалостный эндшпиль.',
    quote: 'Никакой суеты — только точные ходы и чистая логика.',
  },
  {
    id: 'nakamura',
    name: 'Хикару Накамура',
    elo: 2550,
    tier: 'master',
    piece: 'n',
    avatar: 'nakamura',
    bio: 'Молниеносная тактика, острые боковые линии и убойный блиц.',
    quote: 'Давай живее! Я уже посчитал на 8 ходов вперёд.',
  },
  {
    id: 'magnus',
    name: 'Магнус Карлсен',
    elo: 2800,
    tier: 'master',
    piece: 'q',
    avatar: 'magnus',
    bio: 'Выжимает победу из равных позиций и не оставляет шансов в эндшпиле.',
    quote: 'Равный эндшпиль? Отлично, значит я уже выиграл.',
  },
  {
    id: 'stockfish-max',
    name: 'Stockfish 19',
    elo: 3000,
    tier: 'master',
    piece: 'k',
    avatar: 'engine',
    bio: 'Холодный кремниевый расчёт без ограничений по силе.',
    quote: 'Глубина 19. Оценка +0.00. Попробуй меня удивить.',
  },
];

export const DEFAULT_BOT_ID = 'martin';
export const CUSTOM_BOT_ID = 'custom';

export function resolveBotProfile(botId: string, customElo: number): BotProfile {
  if (botId !== CUSTOM_BOT_ID) {
    const found = BOT_ROSTER.find((bot) => bot.id === botId);
    if (found) return found;
  }

  const elo = clampElo(customElo);
  return {
    id: CUSTOM_BOT_ID,
    name: 'Stockfish',
    elo,
    tier: elo < 800 ? 'beginner' : elo < 1400 ? 'casual' : elo < 2200 ? 'club' : 'master',
    piece: 'k',
    avatar: 'custom',
    bio: getEloDescription(elo),
    quote: 'Выставь любой рейтинг от 300 до 3000 Эло — сыграем на равных.',
    isCustom: true,
  };
}
