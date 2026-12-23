import type { BotProfile, BotTierId } from '../engine/bots';
import {
  getBotPersonality,
  type BotReactionEvent,
} from '../engine/botPersonality';
import { clampElo } from '../engine/eloConfig';
import type { ChessPuzzle } from '../game/puzzles';
import type { GameStatusInfo } from '../game/types';
import type { MoveClassification } from '../review/reviewClassifier';
import type { Locale } from './types';

export const UI_STRINGS = {
  ru: {
    'app.pageTitle': 'DDChess — Офлайн-шахматы со Stockfish',
    'common.you': 'Вы',
    'common.white': 'Белые',
    'common.black': 'Чёрные',
    'common.random': 'Случ.',
    'common.randomFull': 'Случайный цвет',
    'common.thinking': 'думает…',
    'common.cancel': 'Отмена',
    'common.close': 'Закрыть',
    'common.retry': 'Повторить',
    'common.undo': 'Отменить ход',
    'common.flip': 'Перевернуть',
    'common.flipBoard': 'Перевернуть доску',
    'common.rematch': 'Реванш',
    'common.clearBoard': 'Очистить доску',
    'common.clearShort': 'Очистить',
    'common.pause': 'Пауза',
    'common.resume': 'Продолжить',
    'common.speed': 'Темп',
    'common.turn': 'Сейчас ходит',
    'common.movesUnit': 'ход.',

    'nav.aria': 'Разделы',
    'nav.home': 'Главная',
    'nav.bots': 'Боты',
    'nav.play': 'Партия',
    'nav.puzzles': 'Задачи',
    'nav.analysis': 'Анализ',
    'nav.activeGame': 'Активная партия',
    'nav.engineError': 'Ошибка движка',
    'nav.engineLoading': 'Загрузка…',
    'nav.langLabel': 'Язык',

    'home.title': 'Главная',
    'home.puzzlesLabel': 'Задачи',
    'home.streakLabel': 'Серия',
    'home.quickStartAria': 'Быстрый старт',
    'home.sideAria': 'Цвет фигур',
    'home.playBot': 'Играть с ботом',
    'home.resumeGame': 'Продолжить партию',
    'home.chooseBot': 'Выбрать бота',
    'home.botArena': 'Битва ботов',
    'home.botArenaMeta': 'Бот vs Бот',
    'home.local2p': 'Вдвоём за доской',
    'home.local2pMeta': 'Офлайн 1 на 1',
    'home.analysis': 'Анализ позиции',
    'home.currentGame': 'Текущая партия',
    'home.quickGame': 'Быстрая партия',
    'home.moveNumber': 'ход {n}',
    'home.continue': 'Продолжить',
    'home.startGame': 'Начать партию',
    'home.puzzleKicker': 'Задача · {rating}',
    'home.solvePuzzles': 'Решать задачи',
    'home.reviewKicker': 'Разбор',
    'home.vsOpponentResult': 'против {name} ({result})',
    'home.freeAnalysis': 'Свободная доска анализа',
    'home.reviewGame': 'Разобрать партию',
    'home.spotlightTitle': 'Соперник дня',
    'home.prevBot': 'Предыдущий бот',
    'home.nextBot': 'Следующий бот',
    'home.play': 'Сыграть',
    'home.allBots': 'Все боты',
    'home.yourGames': 'Твои партии',
    'home.archiveEmpty':
      'Завершённые партии сохраняются локально — здесь можно открыть любую из них для разбора со Stockfish.',
    'home.reviewBtn': 'Разбор',

    'bots.aria': 'Выбор бота',
    'bots.title': 'Боты',
    'bots.modeAria': 'Режим игры с ботами',
    'bots.modeVsBot': 'vs Бот',
    'bots.modeBattle': 'Бот vs Бот',
    'bots.toGame': 'К партии ({name}) →',
    'bots.swapSides': 'Поменять стороны',
    'bots.featuredAria': 'Популярные боты',
    'bots.pickForWhite': 'Выбор для белых',
    'bots.pickForBlack': 'Выбор для чёрных',
    'bots.allBots': 'Все боты',
    'bots.customTitle': 'Свой рейтинг',
    'bots.customBio': 'Точная настройка от 300 до 3000 Эло',
    'bots.customSliderAria': 'Свой рейтинг Эло',
    'bots.sideLabel': 'Сторона',
    'bots.playWhite': 'Играть белыми',
    'bots.playBlack': 'Играть чёрными',
    'bots.startPlay': 'Играть',
    'bots.battleSpeedLabel': 'Темп битвы',
    'bots.battleSpeedAria': 'Темп битвы ботов',
    'bots.startBattle': 'Битва: {white} vs {black}',

    'play.player2': 'Игрок 2',
    'play.player2Local': 'Игрок 2 (локально)',
    'play.boardNavAria': 'Управление партией',
    'play.analysisNavAria': 'Перемотка анализа',
    'play.controlsAria': 'Управление партией',
    'play.twoPlayersTitle': 'Вдвоём за доской',
    'play.twoPlayersDesc':
      'Передавайте ход на одном устройстве с полной проверкой правил.',
    'play.analysisTitle': 'Анализ позиции',
    'play.analysisDesc':
      'Двигайте фигуры за обе стороны — Stockfish оценивает каждый ход.',
    'play.bestLinePrefix': 'Лучшая линия: {line}',
    'play.changeBattle': 'Настроить битву',
    'play.changeBot': 'Сменить бота',
    'play.chooseBot': 'Выбор бота',
    'play.gameReview': 'Гейм ревью',
    'play.analysisTabsAria': 'Панель анализа',
    'play.tabReview': 'Ревью',
    'play.tabMoves': 'Ходы ({count})',
    'play.summaryTitle': 'Сводка партии',
    'play.summaryBtn': 'Сводка',
    'play.keyMomentShort': 'Ключ →',
    'play.keyMomentsCount': 'Ключ ({count}) →',
    'play.lineShort': 'Линия: {line}',
    'play.readyToReview': 'Готово к разбору',
    'play.startReviewShort': 'Гейм Ревью',
    'play.reviewProgressShort': 'Гейм Ревью: {done} / {total}',
    'play.whiteAcc': 'Белые {acc}%',
    'play.blackAcc': 'Чёрные {acc}%',

    'history.aria': 'История ходов (PGN)',
    'history.title': 'Запись партии',
    'history.copied': 'Скопировано',
    'history.navAria': 'Навигация по ходам',
    'history.goStart': 'В начало партии',
    'history.goStartHint': 'В начало (Home)',
    'history.stepBack': 'Предыдущий ход',
    'history.stepBackHint': 'Назад (←)',
    'history.stepForward': 'Следующий ход',
    'history.stepForwardHint': 'Вперёд (→)',
    'history.goEnd': 'К последнему ходу',
    'history.goEndHint': 'В конец (End)',
    'history.tickerAria': 'Лента ходов',

    'promo.title': 'Превращение пешки',
    'promo.subtitle': 'Выберите фигуру для поля {square}',
    'promo.q': 'Ферзь',
    'promo.r': 'Ладья',
    'promo.b': 'Слон',
    'promo.n': 'Конь',

    'puzzles.solvedBanner': 'Задача решена!',
    'puzzles.wrongBanner': 'Неверный ход — попробуйте другой',
    'puzzles.whiteToMove': 'Ход белых — найдите лучший удар',
    'puzzles.blackToMove': 'Ход чёрных — найдите лучший удар',
    'puzzles.ratingLine': 'Рейтинг задачи: {rating}',
    'puzzles.solvedBadge': ' · Решено',
    'puzzles.hint': 'Подсказка',
    'puzzles.reset': 'Сбросить',
    'puzzles.next': 'Следующая задача →',
    'puzzles.catalog': 'Каталог ({solved}/{total})',

    'review.title': 'Гейм Ревью',
    'review.progressAria': 'Прогресс анализа',
    'review.runningHint': 'Stockfish 19 разбирает каждый ход локально…',
    'review.errorFallback': 'Не удалось выполнить разбор.',
    'review.idleDesc':
      'Оценка точности белых и чёрных, график преимущества, поиск ошибок, зевков и пояснения тренера.',
    'review.startBtn': 'Запустить Гейм Ревью',
    'review.recalcBtn': 'Пересчитать',
    'review.bestMove': 'Лучший ход:',
    'review.refutation': 'Ответ: {line}',
    'review.placeholder':
      'Выберите ход в бланке или на графике, чтобы увидеть разбор.',
    'review.nextKeyMoment': 'Ключевой момент ({count}) →',
    'review.noErrors': 'Ошибок и зевков не найдено',
    'review.sumGreatBest': 'Отличные / Лучшие',
    'review.sumStrongGood': 'Сильные / Хорошие',
    'review.sumInaccuracy': 'Неточности',
    'review.sumMistake': 'Ошибки',
    'review.sumBlunder': 'Зевки',
    'theme.btnLabel': 'Стили',
    'theme.dialogTitle': 'Стиль доски и фигур',
    'theme.presetsTitle': 'Готовые наборы',
    'theme.piecesTitle': 'Фигуры',
    'theme.boardTitle': 'Доска',
    'theme.previewTitle': 'Предпросмотр',
    'common.resign': 'Сдаться',
    'common.soundOn': 'Звук вкл.',
    'common.soundOff': 'Звук выкл.',
    'common.evalOn': 'Оценка вкл.',
    'common.evalOff': 'Оценка выкл.',
    'time.label': 'Контроль',
    'time.unlimited': 'Без часов',
    'bots.defeatedCount': 'Побеждено: {count}/{total}',
    'bots.defeatedBadge': 'Побеждён',
    'play.chessComBtn': 'Chess.com',
    'play.importBtn': 'Импорт FEN/PGN',
    'play.playFromHere': 'Играть с ботом',
    'home.chessCom': 'Импорт с Chess.com',
    'home.chessComMeta': 'Разбор партии',
    'import.title': 'Импорт партии',
    'import.tabChessCom': 'Chess.com',
    'import.tabPgn': 'FEN / PGN',
    'import.pgnLabel': 'Строка FEN или текст PGN',
    'import.autoReviewLabel': 'Сразу запустить Гейм Ревью со Stockfish',
    'import.chessComUsernameLabel': 'Никнейм или ссылка на профиль Chess.com',
    'import.chessComUsernamePlaceholder': 'Например: hikaru или chess.com/member/hikaru',
    'import.chessComHint': 'Загружает последние партии через публичный API Chess.com. Нажмите на партию — она откроется с автоанализом.',
    'import.fetchBtn': 'Загрузить',
    'import.loadingBtn': 'Загрузка…',
    'import.analyzeAction': 'Анализ →',
    'import.filterAll': 'Все',
    'import.classBullet': 'Пуля',
    'import.classBlitz': 'Блиц',
    'import.classRapid': 'Рапид',
    'import.classDaily': 'Заочно',
    'import.classOther': 'Другое',
    'import.archiveRecent': 'Последние',
    'import.archiveLabel': 'Месяц архива',
    'import.gamesFound': 'Найдено партий: {count}',
    'import.noFilteredGames': 'Нет партий для выбранного контроля.',
    'import.outcomeWin': 'Победа',
    'import.outcomeLoss': 'Пораж.',
    'import.outcomeDraw': 'Ничья',
    'import.errEmptyUsername': 'Введите никнейм Chess.com.',
    'import.errInvalidUsername': 'Неверный никнейм или ссылка на профиль.',
    'import.errGameUrlNeedsUsername': 'Публичный API Chess.com не отдаёт партию по одной ссылке. Введите никнейм игрока — партия появится в списке.',
    'import.errUserNotFound': 'Игрок не найден на Chess.com.',
    'import.errNoGames': 'Стандартные партии не найдены.',
    'import.errRateLimited': 'Слишком много запросов к Chess.com. Подождите немного и попробуйте снова.',
    'import.errNetwork': 'Не удалось связаться с Chess.com API. Проверьте подключение к интернету.',
    'import.placeholder': 'Вставьте строку FEN или текст партии PGN…',
    'import.loadBtn': 'Загрузить',
    'import.errorEmpty': 'Вставьте FEN или PGN перед загрузкой.',
    'import.errorInvalid': 'Не удалось распознать FEN или PGN.',
    'history.openingLabel': 'Дебют',
    'home.lanPlay': 'Играть по сети (LAN)',
    'home.lanPlayMeta': 'Wi-Fi / Radmin VPN',
    'common.drawOffer': 'Ничья',
    'common.accept': 'Принять',
    'common.decline': 'Отклонить',
    'common.disconnect': 'Отключиться',
    'common.copy': 'Копировать',
    'common.copied': 'Скопировано',
    'lan.title': 'Игра по локальной сети',
    'lan.playerName': 'Ваше имя',
    'lan.playerNamePlaceholder': 'Игрок',
    'lan.tabHost': 'Создать игру',
    'lan.tabJoin': 'Подключиться',
    'lan.portLabel': 'Порт',
    'lan.createRoom': 'Создать комнату',
    'lan.stopRoom': 'Остановить комнату',
    'lan.waitingPeer': 'Комната открыта — ждём подключения соперника…',
    'lan.yourAddresses': 'Адреса для подключения (отправьте другу)',
    'lan.copyAddress': 'Копировать IP',
    'lan.copyLink': 'Ссылка',
    'lan.noAddresses': 'Не найдены активные IPv4-адреса. Проверьте Wi-Fi или Radmin VPN.',
    'lan.radminHint': 'Для Radmin VPN / Wi-Fi друг может ввести IP (например 26.x.x.x:8765) или открыть ссылку в браузере.',
    'lan.addressLabel': 'IP-адрес или ссылка хоста',
    'lan.addressPlaceholder': '26.12.34.56 или 192.168.1.10:8765',
    'lan.connectBtn': 'Подключиться',
    'lan.connecting': 'Подключение…',
    'lan.recentHosts': 'Недавние адреса',
    'lan.discoveredRooms': 'Комнаты в Wi-Fi',
    'lan.scanBtn': 'Обновить',
    'lan.scanning': 'Поиск…',
    'lan.noRoomsFound': 'Открытых комнат в Wi-Fi не найдено. Введите IP вручную (для Radmin VPN).',
    'lan.connectedTitle': 'Соединение установлено',
    'lan.connectedDesc': 'Соперник: {name}. Партия синхронизирована.',
    'lan.openBoard': 'К доске',
    'lan.modeTitle': 'Партия по сети',
    'lan.modeDesc': 'Соперник: {name}',
    'lan.statusConnected': 'В сети',
    'lan.statusWaiting': 'Ожидание',
    'lan.statusDisconnected': 'Соперник отключился',
    'lan.ping': '{ms} мс',
    'lan.drawOfferedSent': 'Предложение ничьей отправлено…',
    'lan.drawOfferedIncoming': 'Соперник предлагает ничью',
    'lan.rematchOfferedSent': 'Запрос на реванш отправлен…',
    'lan.rematchOfferedIncoming': 'Соперник предлагает реванш',
    'lan.errTimeout': 'Не удалось подключиться: время ожидания истекло.',
    'lan.errConnectionFailed': 'Ошибка подключения. Проверьте IP, порт и сеть (Radmin / Wi-Fi).',
    'lan.errMixedContent': 'Браузер заблокировал ws:// со страницы HTTPS. Откройте локальный URL (http://) или используйте APK.',
    'lan.errNoLocalServer': 'Для хоста из браузера запустите сервер командой npm run lan (или используйте Android APK).',
    'lan.errInvalidAddress': 'Неверный формат адреса. Пример: 26.12.34.56 или 192.168.1.5:8765.',
    'lan.errNoHost': 'Хост ещё не создал комнату на этом адресе.',
    'lan.errRoomFull': 'В комнате уже играют двое.',
    'bar.more': 'Ещё',
    'bar.undo': 'Отмена',
    'bar.back': 'Пред.',
    'bar.forward': 'След.',
    'bar.start': 'Начало',
    'bar.end': 'Конец',
    'bar.optionsTitle': 'Опции партии',
    'bar.review': 'Разбор',
  },

  uk: {
    'app.pageTitle': 'DDChess — Офлайн-шахи зі Stockfish',
    'common.you': 'Ви',
    'common.white': 'Білі',
    'common.black': 'Чорні',
    'common.random': 'Випад.',
    'common.randomFull': 'Випадковий колір',
    'common.thinking': 'думає…',
    'common.cancel': 'Скасувати',
    'common.close': 'Закрити',
    'common.retry': 'Повторити',
    'common.undo': 'Скасувати хід',
    'common.flip': 'Перевернути',
    'common.flipBoard': 'Перевернути дошку',
    'common.rematch': 'Реванш',
    'common.clearBoard': 'Очистити дошку',
    'common.clearShort': 'Очистити',
    'common.pause': 'Пауза',
    'common.resume': 'Продовжити',
    'common.speed': 'Темп',
    'common.turn': 'Зараз ходить',
    'common.movesUnit': 'хід.',

    'nav.aria': 'Розділи',
    'nav.home': 'Головна',
    'nav.bots': 'Боти',
    'nav.play': 'Партія',
    'nav.puzzles': 'Задачі',
    'nav.analysis': 'Аналіз',
    'nav.activeGame': 'Активна партія',
    'nav.engineError': 'Помилка рушія',
    'nav.engineLoading': 'Завантаження…',
    'nav.langLabel': 'Мова',

    'home.title': 'Головна',
    'home.puzzlesLabel': 'Задачі',
    'home.streakLabel': 'Серія',
    'home.quickStartAria': 'Швидкий старт',
    'home.sideAria': 'Колір фігур',
    'home.playBot': 'Грати з ботом',
    'home.resumeGame': 'Продовжити партію',
    'home.chooseBot': 'Обрати бота',
    'home.botArena': 'Битва ботів',
    'home.botArenaMeta': 'Бот vs Бот',
    'home.local2p': 'Удвох за дошкою',
    'home.local2pMeta': 'Офлайн 1 на 1',
    'home.analysis': 'Аналіз позиції',
    'home.currentGame': 'Поточна партія',
    'home.quickGame': 'Швидка партія',
    'home.moveNumber': 'хід {n}',
    'home.continue': 'Продовжити',
    'home.startGame': 'Почати партію',
    'home.puzzleKicker': 'Задача · {rating}',
    'home.solvePuzzles': 'Розв’язувати задачі',
    'home.reviewKicker': 'Розбір',
    'home.vsOpponentResult': 'проти {name} ({result})',
    'home.freeAnalysis': 'Вільна дошка аналізу',
    'home.reviewGame': 'Розібрати партію',
    'home.spotlightTitle': 'Суперник дня',
    'home.prevBot': 'Попередній бот',
    'home.nextBot': 'Наступний бот',
    'home.play': 'Зіграти',
    'home.allBots': 'Усі боти',
    'home.yourGames': 'Твої партії',
    'home.archiveEmpty':
      'Завершені партії зберігаються локально — тут можна відкрити будь-яку з них для розбору зі Stockfish.',
    'home.reviewBtn': 'Розбір',

    'bots.aria': 'Вибір бота',
    'bots.title': 'Боти',
    'bots.modeAria': 'Режим гри з ботами',
    'bots.modeVsBot': 'vs Бот',
    'bots.modeBattle': 'Бот vs Бот',
    'bots.toGame': 'До партії ({name}) →',
    'bots.swapSides': 'Поміняти сторони',
    'bots.featuredAria': 'Популярні боти',
    'bots.pickForWhite': 'Вибір для білих',
    'bots.pickForBlack': 'Вибір для чорних',
    'bots.allBots': 'Усі боти',
    'bots.customTitle': 'Свій рейтинг',
    'bots.customBio': 'Точне налаштування від 300 до 3000 Ело',
    'bots.customSliderAria': 'Свій рейтинг Ело',
    'bots.sideLabel': 'Сторона',
    'bots.playWhite': 'Грати білими',
    'bots.playBlack': 'Грати чорними',
    'bots.startPlay': 'Грати',
    'bots.battleSpeedLabel': 'Темп битви',
    'bots.battleSpeedAria': 'Темп битви ботів',
    'bots.startBattle': 'Битва: {white} vs {black}',

    'play.player2': 'Гравець 2',
    'play.player2Local': 'Гравець 2 (локально)',
    'play.boardNavAria': 'Керування партією',
    'play.analysisNavAria': 'Перемотування аналізу',
    'play.controlsAria': 'Керування партією',
    'play.twoPlayersTitle': 'Удвох за дошкою',
    'play.twoPlayersDesc':
      'Передавайте хід на одному пристрої з повною перевіркою правил.',
    'play.analysisTitle': 'Аналіз позиції',
    'play.analysisDesc':
      'Рухайте фігури за обидві сторони — Stockfish оцінює кожен хід.',
    'play.bestLinePrefix': 'Найкраща лінія: {line}',
    'play.changeBattle': 'Налаштувати битву',
    'play.changeBot': 'Змінити бота',
    'play.chooseBot': 'Вибір бота',
    'play.gameReview': 'Гейм рев’ю',
    'play.analysisTabsAria': 'Панель аналізу',
    'play.tabReview': 'Рев’ю',
    'play.tabMoves': 'Ходи ({count})',
    'play.summaryTitle': 'Підсумок партії',
    'play.summaryBtn': 'Підсумок',
    'play.keyMomentShort': 'Ключ →',
    'play.keyMomentsCount': 'Ключ ({count}) →',
    'play.lineShort': 'Лінія: {line}',
    'play.readyToReview': 'Готово до розбору',
    'play.startReviewShort': 'Гейм Рев’ю',
    'play.reviewProgressShort': 'Гейм Рев’ю: {done} / {total}',
    'play.whiteAcc': 'Білі {acc}%',
    'play.blackAcc': 'Чорні {acc}%',

    'history.aria': 'Історія ходів (PGN)',
    'history.title': 'Запис партії',
    'history.copied': 'Скопійовано',
    'history.navAria': 'Навігація по ходах',
    'history.goStart': 'На початок партії',
    'history.goStartHint': 'На початок (Home)',
    'history.stepBack': 'Попередній хід',
    'history.stepBackHint': 'Назад (←)',
    'history.stepForward': 'Наступний хід',
    'history.stepForwardHint': 'Вперед (→)',
    'history.goEnd': 'До останнього ходу',
    'history.goEndHint': 'У кінець (End)',
    'history.tickerAria': 'Стрічка ходів',

    'promo.title': 'Перетворення пішака',
    'promo.subtitle': 'Оберіть фігуру для поля {square}',
    'promo.q': 'Ферзь',
    'promo.r': 'Тура',
    'promo.b': 'Слон',
    'promo.n': 'Кінь',

    'puzzles.solvedBanner': 'Задачу розв’язано!',
    'puzzles.wrongBanner': 'Хибний хід — спробуйте інший',
    'puzzles.whiteToMove': 'Хід білих — знайдіть найкращий удар',
    'puzzles.blackToMove': 'Хід чорних — знайдіть найкращий удар',
    'puzzles.ratingLine': 'Рейтинг задачі: {rating}',
    'puzzles.solvedBadge': ' · Розв’язано',
    'puzzles.hint': 'Підказка',
    'puzzles.reset': 'Скинути',
    'puzzles.next': 'Наступна задача →',
    'puzzles.catalog': 'Каталог ({solved}/{total})',

    'review.title': 'Гейм Рев’ю',
    'review.progressAria': 'Прогрес аналізу',
    'review.runningHint': 'Stockfish 19 розбирає кожен хід локально…',
    'review.errorFallback': 'Не вдалося виконати розбір.',
    'review.idleDesc':
      'Оцінка точності білих і чорних, графік переваги, пошук помилок, зевків та пояснення тренера.',
    'review.startBtn': 'Запустити Гейм Рев’ю',
    'review.recalcBtn': 'Перерахувати',
    'review.bestMove': 'Найкращий хід:',
    'review.refutation': 'Відповідь: {line}',
    'review.placeholder':
      'Оберіть хід у записі або на графіку, щоб побачити розбір.',
    'review.nextKeyMoment': 'Ключовий момент ({count}) →',
    'review.noErrors': 'Помилок і зевків не знайдено',
    'review.sumGreatBest': 'Чудові / Найкращі',
    'review.sumStrongGood': 'Сильні / Добрі',
    'review.sumInaccuracy': 'Неточності',
    'review.sumMistake': 'Помилки',
    'review.sumBlunder': 'Зевки',
    'theme.btnLabel': 'Стилі',
    'theme.dialogTitle': 'Стиль дошки та фігур',
    'theme.presetsTitle': 'Готові набори',
    'theme.piecesTitle': 'Фігури',
    'theme.boardTitle': 'Дошка',
    'theme.previewTitle': 'Попередній перегляд',
    'common.resign': 'Здатися',
    'common.soundOn': 'Звук увімк.',
    'common.soundOff': 'Звук вимк.',
    'common.evalOn': 'Оцінка увімк.',
    'common.evalOff': 'Оцінка вимк.',
    'time.label': 'Контроль',
    'time.unlimited': 'Без годинника',
    'bots.defeatedCount': 'Переможено: {count}/{total}',
    'bots.defeatedBadge': 'Переможено',
    'play.chessComBtn': 'Chess.com',
    'play.importBtn': 'Імпорт FEN/PGN',
    'play.playFromHere': 'Грати з ботом',
    'home.chessCom': 'Імпорт з Chess.com',
    'home.chessComMeta': 'Розбір партії',
    'import.title': 'Імпорт партії',
    'import.tabChessCom': 'Chess.com',
    'import.tabPgn': 'FEN / PGN',
    'import.pgnLabel': 'Рядок FEN або текст PGN',
    'import.autoReviewLabel': 'Одразу запустити Гейм Рев’ю зі Stockfish',
    'import.chessComUsernameLabel': 'Нікнейм або посилання на профіль Chess.com',
    'import.chessComUsernamePlaceholder': 'Наприклад: hikaru або chess.com/member/hikaru',
    'import.chessComHint': 'Завантажує останні партії через публічний API Chess.com. Натисніть на партію — вона відкриється з автоаналізом.',
    'import.fetchBtn': 'Завантажити',
    'import.loadingBtn': 'Завантаження…',
    'import.analyzeAction': 'Аналіз →',
    'import.filterAll': 'Усі',
    'import.classBullet': 'Куля',
    'import.classBlitz': 'Бліц',
    'import.classRapid': 'Рапід',
    'import.classDaily': 'Заочно',
    'import.classOther': 'Інше',
    'import.archiveRecent': 'Останні',
    'import.archiveLabel': 'Місяць архіву',
    'import.gamesFound': 'Знайдено партій: {count}',
    'import.noFilteredGames': 'Немає партій для обраного контролю.',
    'import.outcomeWin': 'Перемога',
    'import.outcomeLoss': 'Поразка',
    'import.outcomeDraw': 'Нічия',
    'import.errEmptyUsername': 'Введіть нікнейм Chess.com.',
    'import.errInvalidUsername': 'Невірний нікнейм або посилання на профіль.',
    'import.errGameUrlNeedsUsername': 'Публічний API Chess.com не віддає партію за одним посиланням. Введіть нікнейм гравця — партія з’явиться у списку.',
    'import.errUserNotFound': 'Гравця не знайдено на Chess.com.',
    'import.errNoGames': 'Стандартних партій не знайдено.',
    'import.errRateLimited': 'Забагато запитів до Chess.com. Зачекайте трохи й спробуйте знову.',
    'import.errNetwork': 'Не вдалося з’єднатися з Chess.com API. Перевірте інтернет.',
    'import.placeholder': 'Вставте рядок FEN або текст партії PGN…',
    'import.loadBtn': 'Завантажити',
    'import.errorEmpty': 'Вставте FEN або PGN перед завантаженням.',
    'import.errorInvalid': 'Не вдалося розпізнати FEN або PGN.',
    'history.openingLabel': 'Дебют',
    'home.lanPlay': 'Грати по мережі (LAN)',
    'home.lanPlayMeta': 'Wi-Fi / Radmin VPN',
    'common.drawOffer': 'Нічия',
    'common.accept': 'Прийняти',
    'common.decline': 'Відхилити',
    'common.disconnect': 'Відключитися',
    'common.copy': 'Копіювати',
    'common.copied': 'Скопійовано',
    'lan.title': 'Гра по локальній мережі',
    'lan.playerName': 'Ваше ім’я',
    'lan.playerNamePlaceholder': 'Гравець',
    'lan.tabHost': 'Створити гру',
    'lan.tabJoin': 'Підключитися',
    'lan.portLabel': 'Порт',
    'lan.createRoom': 'Створити кімнату',
    'lan.stopRoom': 'Зупинити кімнату',
    'lan.waitingPeer': 'Кімната відкрита — чекаємо на суперника…',
    'lan.yourAddresses': 'Адреси для підключення (надішліть другу)',
    'lan.copyAddress': 'Копіювати IP',
    'lan.copyLink': 'Посилання',
    'lan.noAddresses': 'Активних IPv4-адрес не знайдено. Перевірте Wi-Fi або Radmin VPN.',
    'lan.radminHint': 'Для Radmin VPN / Wi-Fi друг може ввести IP (наприклад 26.x.x.x:8765) або відкрити посилання в браузері.',
    'lan.addressLabel': 'IP-адреса або посилання хоста',
    'lan.addressPlaceholder': '26.12.34.56 або 192.168.1.10:8765',
    'lan.connectBtn': 'Підключитися',
    'lan.connecting': 'Підключення…',
    'lan.recentHosts': 'Недавні адреси',
    'lan.discoveredRooms': 'Кімнати у Wi-Fi',
    'lan.scanBtn': 'Оновити',
    'lan.scanning': 'Пошук…',
    'lan.noRoomsFound': 'Відкритих кімнат у Wi-Fi не знайдено. Введіть IP вручну (для Radmin VPN).',
    'lan.connectedTitle': 'З’єднання встановлено',
    'lan.connectedDesc': 'Суперник: {name}. Партія синхронізована.',
    'lan.openBoard': 'До дошки',
    'lan.modeTitle': 'Партія по мережі',
    'lan.modeDesc': 'Суперник: {name}',
    'lan.statusConnected': 'У мережі',
    'lan.statusWaiting': 'Очікування',
    'lan.statusDisconnected': 'Суперник відключився',
    'lan.ping': '{ms} мс',
    'lan.drawOfferedSent': 'Пропозицію нічиєї надіслано…',
    'lan.drawOfferedIncoming': 'Суперник пропонує нічию',
    'lan.rematchOfferedSent': 'Запит на реванш надіслано…',
    'lan.rematchOfferedIncoming': 'Суперник пропонує реванш',
    'lan.errTimeout': 'Не вдалося підключитися: час очікування вичерпано.',
    'lan.errConnectionFailed': 'Помилка підключення. Перевірте IP, порт і мережу (Radmin / Wi-Fi).',
    'lan.errMixedContent': 'Браузер заблокував ws:// зі сторінки HTTPS. Відкрийте локальний URL (http://) або використайте APK.',
    'lan.errNoLocalServer': 'Для хоста з браузера запустіть сервер командою npm run lan (або використайте Android APK).',
    'lan.errInvalidAddress': 'Невірний формат адреси. Приклад: 26.12.34.56 або 192.168.1.5:8765.',
    'lan.errNoHost': 'Хост ще не створив кімнату на цій адресі.',
    'lan.errRoomFull': 'У кімнаті вже грають двоє.',
    'bar.more': 'Ще',
    'bar.undo': 'Назад',
    'bar.back': 'Попер.',
    'bar.forward': 'Далі',
    'bar.start': 'Початок',
    'bar.end': 'Кінець',
    'bar.optionsTitle': 'Опції партії',
    'bar.review': 'Розбір',
  },

  en: {
    'app.pageTitle': 'DDChess — Offline Chess with Stockfish',
    'common.you': 'You',
    'common.white': 'White',
    'common.black': 'Black',
    'common.random': 'Random',
    'common.randomFull': 'Random side',
    'common.thinking': 'thinking…',
    'common.cancel': 'Cancel',
    'common.close': 'Close',
    'common.retry': 'Retry',
    'common.undo': 'Undo move',
    'common.flip': 'Flip',
    'common.flipBoard': 'Flip board',
    'common.rematch': 'Rematch',
    'common.clearBoard': 'Clear board',
    'common.clearShort': 'Clear',
    'common.pause': 'Pause',
    'common.resume': 'Resume',
    'common.speed': 'Speed',
    'common.turn': 'To move',
    'common.movesUnit': 'moves',

    'nav.aria': 'Navigation',
    'nav.home': 'Home',
    'nav.bots': 'Bots',
    'nav.play': 'Play',
    'nav.puzzles': 'Puzzles',
    'nav.analysis': 'Analysis',
    'nav.activeGame': 'Active game',
    'nav.engineError': 'Engine error',
    'nav.engineLoading': 'Loading…',
    'nav.langLabel': 'Language',

    'home.title': 'Home',
    'home.puzzlesLabel': 'Puzzles',
    'home.streakLabel': 'Streak',
    'home.quickStartAria': 'Quick start',
    'home.sideAria': 'Piece color',
    'home.playBot': 'Play vs Bot',
    'home.resumeGame': 'Resume Game',
    'home.chooseBot': 'Choose Bot',
    'home.botArena': 'Bot Battle',
    'home.botArenaMeta': 'Bot vs Bot',
    'home.local2p': 'Pass & Play',
    'home.local2pMeta': 'Offline 1v1',
    'home.analysis': 'Analyze Board',
    'home.currentGame': 'Current Game',
    'home.quickGame': 'Quick Game',
    'home.moveNumber': 'move {n}',
    'home.continue': 'Continue',
    'home.startGame': 'Start Game',
    'home.puzzleKicker': 'Puzzle · {rating}',
    'home.solvePuzzles': 'Solve Puzzles',
    'home.reviewKicker': 'Review',
    'home.vsOpponentResult': 'vs {name} ({result})',
    'home.freeAnalysis': 'Free analysis board',
    'home.reviewGame': 'Review Game',
    'home.spotlightTitle': 'Bot Spotlight',
    'home.prevBot': 'Previous bot',
    'home.nextBot': 'Next bot',
    'home.play': 'Play',
    'home.allBots': 'All Bots',
    'home.yourGames': 'Your Games',
    'home.archiveEmpty':
      'Completed games are saved locally — open any of them here for a Stockfish review.',
    'home.reviewBtn': 'Review',

    'bots.aria': 'Bot selector',
    'bots.title': 'Bots',
    'bots.modeAria': 'Bot play mode',
    'bots.modeVsBot': 'vs Bot',
    'bots.modeBattle': 'Bot vs Bot',
    'bots.toGame': 'To game ({name}) →',
    'bots.swapSides': 'Swap sides',
    'bots.featuredAria': 'Featured bots',
    'bots.pickForWhite': 'Choose White bot',
    'bots.pickForBlack': 'Choose Black bot',
    'bots.allBots': 'All Bots',
    'bots.customTitle': 'Custom Elo',
    'bots.customBio': 'Fine-tuned rating from 300 to 3000 Elo',
    'bots.customSliderAria': 'Custom Elo rating',
    'bots.sideLabel': 'Side',
    'bots.playWhite': 'Play as White',
    'bots.playBlack': 'Play as Black',
    'bots.startPlay': 'Play',
    'bots.battleSpeedLabel': 'Battle speed',
    'bots.battleSpeedAria': 'Bot battle speed',
    'bots.startBattle': 'Battle: {white} vs {black}',

    'play.player2': 'Player 2',
    'play.player2Local': 'Player 2 (local)',
    'play.boardNavAria': 'Game controls',
    'play.analysisNavAria': 'Analysis navigation',
    'play.controlsAria': 'Game controls',
    'play.twoPlayersTitle': 'Pass & Play',
    'play.twoPlayersDesc':
      'Take turns on a single device with full chess rules validation.',
    'play.analysisTitle': 'Position Analysis',
    'play.analysisDesc':
      'Move pieces for both sides — Stockfish evaluates every move.',
    'play.bestLinePrefix': 'Best line: {line}',
    'play.changeBattle': 'Setup Battle',
    'play.changeBot': 'Change Bot',
    'play.chooseBot': 'Choose Bot',
    'play.gameReview': 'Game Review',
    'play.analysisTabsAria': 'Analysis panel',
    'play.tabReview': 'Review',
    'play.tabMoves': 'Moves ({count})',
    'play.summaryTitle': 'Game Summary',
    'play.summaryBtn': 'Summary',
    'play.keyMomentShort': 'Key →',
    'play.keyMomentsCount': 'Key ({count}) →',
    'play.lineShort': 'Line: {line}',
    'play.readyToReview': 'Ready for review',
    'play.startReviewShort': 'Game Review',
    'play.reviewProgressShort': 'Review: {done} / {total}',
    'play.whiteAcc': 'White {acc}%',
    'play.blackAcc': 'Black {acc}%',

    'history.aria': 'Move history (PGN)',
    'history.title': 'Move List',
    'history.copied': 'Copied',
    'history.navAria': 'Move navigation',
    'history.goStart': 'Go to start',
    'history.goStartHint': 'Start (Home)',
    'history.stepBack': 'Previous move',
    'history.stepBackHint': 'Back (←)',
    'history.stepForward': 'Next move',
    'history.stepForwardHint': 'Forward (→)',
    'history.goEnd': 'Go to latest move',
    'history.goEndHint': 'End (End)',
    'history.tickerAria': 'Move ticker',

    'promo.title': 'Pawn Promotion',
    'promo.subtitle': 'Choose a piece for {square}',
    'promo.q': 'Queen',
    'promo.r': 'Rook',
    'promo.b': 'Bishop',
    'promo.n': 'Knight',

    'puzzles.solvedBanner': 'Puzzle solved!',
    'puzzles.wrongBanner': 'Wrong move — try another',
    'puzzles.whiteToMove': 'White to move — find the best strike',
    'puzzles.blackToMove': 'Black to move — find the best strike',
    'puzzles.ratingLine': 'Puzzle rating: {rating}',
    'puzzles.solvedBadge': ' · Solved',
    'puzzles.hint': 'Hint',
    'puzzles.reset': 'Reset',
    'puzzles.next': 'Next Puzzle →',
    'puzzles.catalog': 'Catalog ({solved}/{total})',

    'review.title': 'Game Review',
    'review.progressAria': 'Analysis progress',
    'review.runningHint': 'Stockfish 19 is analyzing every move locally…',
    'review.errorFallback': 'Failed to run game review.',
    'review.idleDesc':
      'White & Black accuracy, advantage graph, mistake/blunder detection, and coach explanations.',
    'review.startBtn': 'Start Game Review',
    'review.recalcBtn': 'Re-analyze',
    'review.bestMove': 'Best move:',
    'review.refutation': 'Line: {line}',
    'review.placeholder':
      'Select a move in the list or on the graph to see the coach verdict.',
    'review.nextKeyMoment': 'Key moment ({count}) →',
    'review.noErrors': 'No mistakes or blunders found',
    'review.sumGreatBest': 'Great / Best',
    'review.sumStrongGood': 'Excellent / Good',
    'review.sumInaccuracy': 'Inaccuracies',
    'review.sumMistake': 'Mistakes',
    'review.sumBlunder': 'Blunders',
    'theme.btnLabel': 'Themes',
    'theme.dialogTitle': 'Board & Piece Styles',
    'theme.presetsTitle': 'Quick Presets',
    'theme.piecesTitle': 'Pieces',
    'theme.boardTitle': 'Board',
    'theme.previewTitle': 'Live Preview',
    'common.resign': 'Resign',
    'common.soundOn': 'Sound On',
    'common.soundOff': 'Sound Off',
    'common.evalOn': 'Eval On',
    'common.evalOff': 'Eval Off',
    'time.label': 'Clock',
    'time.unlimited': 'No clock',
    'bots.defeatedCount': 'Defeated: {count}/{total}',
    'bots.defeatedBadge': 'Defeated',
    'play.chessComBtn': 'Chess.com',
    'play.importBtn': 'Import FEN/PGN',
    'play.playFromHere': 'Play vs Bot',
    'home.chessCom': 'Import from Chess.com',
    'home.chessComMeta': 'Auto Game Review',
    'import.title': 'Import Game',
    'import.tabChessCom': 'Chess.com',
    'import.tabPgn': 'FEN / PGN',
    'import.pgnLabel': 'FEN string or PGN text',
    'import.autoReviewLabel': 'Start Stockfish Game Review automatically',
    'import.chessComUsernameLabel': 'Chess.com username or profile URL',
    'import.chessComUsernamePlaceholder': 'e.g. hikaru or chess.com/member/hikaru',
    'import.chessComHint': 'Fetches recent games from the public Chess.com API. Click any game to open Analysis with automatic Stockfish review.',
    'import.fetchBtn': 'Load',
    'import.loadingBtn': 'Loading…',
    'import.analyzeAction': 'Analyze →',
    'import.filterAll': 'All',
    'import.classBullet': 'Bullet',
    'import.classBlitz': 'Blitz',
    'import.classRapid': 'Rapid',
    'import.classDaily': 'Daily',
    'import.classOther': 'Other',
    'import.archiveRecent': 'Recent',
    'import.archiveLabel': 'Archive month',
    'import.gamesFound': 'Games found: {count}',
    'import.noFilteredGames': 'No games match the selected time class.',
    'import.outcomeWin': 'Win',
    'import.outcomeLoss': 'Loss',
    'import.outcomeDraw': 'Draw',
    'import.errEmptyUsername': 'Enter a Chess.com username.',
    'import.errInvalidUsername': 'Invalid username or profile URL.',
    'import.errGameUrlNeedsUsername': 'Chess.com public API cannot fetch a game by URL alone. Enter the player username to find it in the list.',
    'import.errUserNotFound': 'Player not found on Chess.com.',
    'import.errNoGames': 'No standard chess games found.',
    'import.errRateLimited': 'Chess.com rate limit reached. Wait a moment and try again.',
    'import.errNetwork': 'Could not reach the Chess.com API. Check your internet connection.',
    'import.placeholder': 'Paste a FEN string or PGN game text…',
    'import.loadBtn': 'Load',
    'import.errorEmpty': 'Paste a FEN or PGN before loading.',
    'import.errorInvalid': 'Could not parse that FEN or PGN.',
    'history.openingLabel': 'Opening',
    'home.lanPlay': 'Play over LAN',
    'home.lanPlayMeta': 'Wi-Fi / Radmin VPN',
    'common.drawOffer': 'Draw',
    'common.accept': 'Accept',
    'common.decline': 'Decline',
    'common.disconnect': 'Disconnect',
    'common.copy': 'Copy',
    'common.copied': 'Copied',
    'lan.title': 'Local Network Play',
    'lan.playerName': 'Your name',
    'lan.playerNamePlaceholder': 'Player',
    'lan.tabHost': 'Host Game',
    'lan.tabJoin': 'Join Game',
    'lan.portLabel': 'Port',
    'lan.createRoom': 'Create Room',
    'lan.stopRoom': 'Stop Room',
    'lan.waitingPeer': 'Room is open — waiting for opponent…',
    'lan.yourAddresses': 'Addresses to share with your friend',
    'lan.copyAddress': 'Copy IP',
    'lan.copyLink': 'Invite Link',
    'lan.noAddresses': 'No active IPv4 addresses detected. Check Wi-Fi or Radmin VPN.',
    'lan.radminHint': 'For Radmin VPN or Wi-Fi, your friend can enter your IP (e.g. 26.x.x.x:8765) or open the invite link.',
    'lan.addressLabel': 'Host IP address or invite link',
    'lan.addressPlaceholder': '26.12.34.56 or 192.168.1.10:8765',
    'lan.connectBtn': 'Connect',
    'lan.connecting': 'Connecting…',
    'lan.recentHosts': 'Recent hosts',
    'lan.discoveredRooms': 'Rooms on Wi-Fi',
    'lan.scanBtn': 'Refresh',
    'lan.scanning': 'Scanning…',
    'lan.noRoomsFound': 'No Wi-Fi rooms found. Enter the host IP manually (e.g. Radmin VPN).',
    'lan.connectedTitle': 'Connected',
    'lan.connectedDesc': 'Opponent: {name}. Match synced.',
    'lan.openBoard': 'Go to Board',
    'lan.modeTitle': 'LAN Match',
    'lan.modeDesc': 'Opponent: {name}',
    'lan.statusConnected': 'Connected',
    'lan.statusWaiting': 'Waiting',
    'lan.statusDisconnected': 'Opponent disconnected',
    'lan.ping': '{ms} ms',
    'lan.drawOfferedSent': 'Draw offer sent…',
    'lan.drawOfferedIncoming': 'Opponent offers a draw',
    'lan.rematchOfferedSent': 'Rematch request sent…',
    'lan.rematchOfferedIncoming': 'Opponent offers a rematch',
    'lan.errTimeout': 'Connection timed out.',
    'lan.errConnectionFailed': 'Connection failed. Check IP, port, and network (Radmin / Wi-Fi).',
    'lan.errMixedContent': 'Browser blocked ws:// from HTTPS. Open the local http:// URL or use the Android APK.',
    'lan.errNoLocalServer': 'To host from a browser, start the server via npm run lan (or use the Android APK).',
    'lan.errInvalidAddress': 'Invalid address format. Example: 26.12.34.56 or 192.168.1.5:8765.',
    'lan.errNoHost': 'No host room is open at that address yet.',
    'lan.errRoomFull': 'That room already has two players.',
    'bar.more': 'Options',
    'bar.undo': 'Undo',
    'bar.back': 'Back',
    'bar.forward': 'Next',
    'bar.start': 'Start',
    'bar.end': 'End',
    'bar.optionsTitle': 'Game Options',
    'bar.review': 'Review',
  },

  tok: {
    'app.pageTitle': 'DDChess — musi sike pi ilo Stockfish',
    'common.you': 'sina',
    'common.white': 'walo',
    'common.black': 'pimeja',
    'common.random': 'nasin ante',
    'common.randomFull': 'kule pi sona ala',
    'common.thinking': 'li toki insa…',
    'common.cancel': 'pini',
    'common.close': 'pini e lupa',
    'common.retry': 'o sin',
    'common.undo': 'o weka e tawa pini',
    'common.flip': 'o ante',
    'common.flipBoard': 'o ante e supa',
    'common.rematch': 'musi sin',
    'common.clearBoard': 'o weka e ijo ale',
    'common.clearShort': 'weka',
    'common.pause': 'awen',
    'common.resume': 'o tawa',
    'common.speed': 'tenpo',
    'common.turn': 'tenpo tawa ona',
    'common.movesUnit': 'tawa',

    'nav.aria': 'nasin tomo',
    'nav.home': 'open',
    'nav.bots': 'ilo musi',
    'nav.play': 'musi',
    'nav.puzzles': 'sona lili',
    'nav.analysis': 'lukin sona',
    'nav.activeGame': 'musi li lon',
    'nav.engineError': 'pakala ilo',
    'nav.engineLoading': 'kama…',
    'nav.langLabel': 'toki',

    'home.title': 'tomo open',
    'home.puzzlesLabel': 'sona lili',
    'home.streakLabel': 'linja pona',
    'home.quickStartAria': 'open wawa',
    'home.sideAria': 'kule ijo',
    'home.playBot': 'o musi poka ilo',
    'home.resumeGame': 'o awen e musi',
    'home.chooseBot': 'o wile e ilo',
    'home.botArena': 'utala pi ilo tu',
    'home.botArenaMeta': 'ilo vs ilo',
    'home.local2p': 'jan tu lon supa wan',
    'home.local2pMeta': 'jan vs jan',
    'home.analysis': 'o lukin e supa',
    'home.currentGame': 'musi ni',
    'home.quickGame': 'musi sin',
    'home.moveNumber': 'tawa #{n}',
    'home.continue': 'o awen',
    'home.startGame': 'o open',
    'home.puzzleKicker': 'sona lili · {rating}',
    'home.solvePuzzles': 'o alasa e nasin',
    'home.reviewKicker': 'lukin pini',
    'home.vsOpponentResult': 'poka {name} ({result})',
    'home.freeAnalysis': 'supa pi lukin sona',
    'home.reviewGame': 'o lukin e musi',
    'home.spotlightTitle': 'ilo pi tenpo suno ni',
    'home.prevBot': 'ilo pini',
    'home.nextBot': 'ilo sin',
    'home.play': 'o musi',
    'home.allBots': 'ilo ale',
    'home.yourGames': 'musi sina',
    'home.archiveEmpty':
      'musi pini sina li awen lon ni — sina ken lukin e ona kepeken ilo Stockfish.',
    'home.reviewBtn': 'lukin',

    'bots.aria': 'o wile e ilo',
    'bots.title': 'ilo musi',
    'bots.modeAria': 'nasin musi',
    'bots.modeVsBot': 'vs ilo',
    'bots.modeBattle': 'ilo vs ilo',
    'bots.toGame': 'tawa musi ({name}) →',
    'bots.swapSides': 'o ante e poka',
    'bots.featuredAria': 'ilo suli',
    'bots.pickForWhite': 'o wile e ilo walo',
    'bots.pickForBlack': 'o wile e ilo pimeja',
    'bots.allBots': 'ilo ale',
    'bots.customTitle': 'wawa pi wile sina',
    'bots.customBio': 'o pana e nanpa wawa 300 tawa 3000',
    'bots.customSliderAria': 'nanpa wawa Elow',
    'bots.sideLabel': 'poka sina',
    'bots.playWhite': 'o musi kepeken walo',
    'bots.playBlack': 'o musi kepeken pimeja',
    'bots.startPlay': 'o musi',
    'bots.battleSpeedLabel': 'wawa tenpo',
    'bots.battleSpeedAria': 'wawa tenpo pi utala ilo',
    'bots.startBattle': 'utala: {white} vs {black}',

    'play.player2': 'jan nanpa tu',
    'play.player2Local': 'jan tu lon supa wan',
    'play.boardNavAria': 'ilo supa',
    'play.analysisNavAria': 'tawa lukin',
    'play.controlsAria': 'ilo musi',
    'play.twoPlayersTitle': 'jan tu lon supa wan',
    'play.twoPlayersDesc': 'jan tu li tawa lon ilo wan kepeken nasin pona.',
    'play.analysisTitle': 'lukin sona pi supa',
    'play.analysisDesc':
      'o tawa e ijo ale — ilo Stockfish li toki e pona pi tawa wan.',
    'play.bestLinePrefix': 'nasin pona: {line}',
    'play.changeBattle': 'o ante e utala',
    'play.changeBot': 'o ante e ilo',
    'play.chooseBot': 'o wile e ilo',
    'play.gameReview': 'lukin musi',
    'play.analysisTabsAria': 'poki lukin',
    'play.tabReview': 'lukin',
    'play.tabMoves': 'tawa ({count})',
    'play.summaryTitle': 'sona ale pi musi',
    'play.summaryBtn': 'sona ale',
    'play.keyMomentShort': 'suli →',
    'play.keyMomentsCount': 'suli ({count}) →',
    'play.lineShort': 'nasin: {line}',
    'play.readyToReview': 'ken lukin',
    'play.startReviewShort': 'lukin musi',
    'play.reviewProgressShort': 'lukin: {done} / {total}',
    'play.whiteAcc': 'walo {acc}%',
    'play.blackAcc': 'pimeja {acc}%',

    'history.aria': 'lipu tawa (PGN)',
    'history.title': 'lipu tawa',
    'history.copied': 'jo e lipu',
    'history.navAria': 'tawa lon lipu',
    'history.goStart': 'tawa open',
    'history.goStartHint': 'open (Home)',
    'history.stepBack': 'tawa pini',
    'history.stepBackHint': 'pini (←)',
    'history.stepForward': 'tawa sin',
    'history.stepForwardHint': 'sin (→)',
    'history.goEnd': 'tawa pini ale',
    'history.goEndHint': 'pini ale (End)',
    'history.tickerAria': 'linja tawa',

    'promo.title': 'ante pi jan lili',
    'promo.subtitle': 'o wile e ijo sin lon ma {square}',
    'promo.q': 'jan lawa meli',
    'promo.r': 'tomo awen',
    'promo.b': 'jan sona',
    'promo.n': 'soweli tawa',

    'puzzles.solvedBanner': 'pona! sina sona e nasin!',
    'puzzles.wrongBanner': 'tawa ike — o lukin e tawa ante',
    'puzzles.whiteToMove': 'walo li tawa — o alasa e utala pona',
    'puzzles.blackToMove': 'pimeja li tawa — o alasa e utala pona',
    'puzzles.ratingLine': 'wawa pi sona lili: {rating}',
    'puzzles.solvedBadge': ' · pini pona',
    'puzzles.hint': 'sona lili',
    'puzzles.reset': 'open sin',
    'puzzles.next': 'sona lili sin →',
    'puzzles.catalog': 'lipu ale ({solved}/{total})',

    'review.title': 'lukin musi',
    'review.progressAria': 'pali lukin',
    'review.runningHint': 'ilo Stockfish 19 li lukin e tawa ale…',
    'review.errorFallback': 'mi ken ala lukin e musi ni.',
    'review.idleDesc':
      'sona pi tawa pona, sitelen wawa, alasa pi pakala, en toki pi jan pana sona.',
    'review.startBtn': 'o open e lukin musi',
    'review.recalcBtn': 'o lukin sin',
    'review.bestMove': 'tawa pona nanpa wan:',
    'review.refutation': 'utala: {line}',
    'review.placeholder':
      'o luka e tawa wan lon lipu anu lon sitelen tawa lukin e pona ona.',
    'review.nextKeyMoment': 'tenpo suli ({count}) →',
    'review.noErrors': 'pakala li lon ala',
    'review.sumGreatBest': 'wawa / nanpa wan',
    'review.sumStrongGood': 'pona suli / pona',
    'review.sumInaccuracy': 'ike lili',
    'review.sumMistake': 'pakala',
    'review.sumBlunder': 'pakala suli',
    'theme.btnLabel': 'kule',
    'theme.dialogTitle': 'kule pi supa en ijo',
    'theme.presetsTitle': 'kule pona wan',
    'theme.piecesTitle': 'ijo musi',
    'theme.boardTitle': 'supa',
    'theme.previewTitle': 'lukin',
    'common.resign': 'mi anpa',
    'common.soundOn': 'kalama li lon',
    'common.soundOff': 'kalama ala',
    'common.evalOn': 'sona wawa lon',
    'common.evalOff': 'sona wawa ala',
    'time.label': 'tenpo',
    'time.unlimited': 'tenpo ala',
    'bots.defeatedCount': 'anpa: {count}/{total}',
    'bots.defeatedBadge': 'pini anpa',
    'play.chessComBtn': 'Chess.com',
    'play.importBtn': 'kama e FEN/PGN',
    'play.playFromHere': 'musi poka ilo',
    'home.chessCom': 'kama tan Chess.com',
    'home.chessComMeta': 'lukin musi',
    'import.title': 'kama e musi',
    'import.tabChessCom': 'Chess.com',
    'import.tabPgn': 'FEN / PGN',
    'import.pgnLabel': 'sitelen FEN anu lipu PGN',
    'import.autoReviewLabel': 'o open e lukin Stockfish lon tenpo sama',
    'import.chessComUsernameLabel': 'nimi jan lon lipu Chess.com',
    'import.chessComUsernamePlaceholder': 'sama ni: hikaru',
    'import.chessComHint': 'kama e musi pini tan lipu Chess.com. o luka e musi wan tawa lukin.',
    'import.fetchBtn': 'kama',
    'import.loadingBtn': 'mi kama…',
    'import.analyzeAction': 'lukin →',
    'import.filterAll': 'ale',
    'import.classBullet': 'wawa mute',
    'import.classBlitz': 'wawa',
    'import.classRapid': 'insa',
    'import.classDaily': 'suno',
    'import.classOther': 'ante',
    'import.archiveRecent': 'sin',
    'import.archiveLabel': 'mun pini',
    'import.gamesFound': 'musi: {count}',
    'import.noFilteredGames': 'musi ala lon nasin tenpo ni.',
    'import.outcomeWin': 'pona',
    'import.outcomeLoss': 'anpa',
    'import.outcomeDraw': 'sama',
    'import.errEmptyUsername': 'o pana e nimi jan Chess.com.',
    'import.errInvalidUsername': 'nimi jan li pakala.',
    'import.errGameUrlNeedsUsername': 'o pana e nimi jan tawa alasa e musi ni.',
    'import.errUserNotFound': 'jan ni li lon ala Chess.com.',
    'import.errNoGames': 'musi li lon ala.',
    'import.errRateLimited': 'tenpo lili la o sin.',
    'import.errNetwork': 'linja tawa Chess.com li pakala.',
    'import.placeholder': 'o pana e sitelen FEN anu lipu PGN…',
    'import.loadBtn': 'kama',
    'import.errorEmpty': 'o pana e FEN anu PGN.',
    'import.errorInvalid': 'sitelen FEN anu PGN li pakala.',
    'history.openingLabel': 'open',
    'home.lanPlay': 'musi lon kulupu linja',
    'home.lanPlayMeta': 'Wi-Fi / Radmin VPN',
    'common.drawOffer': 'sama',
    'common.accept': 'mi wile',
    'common.decline': 'mi wile ala',
    'common.disconnect': 'weka',
    'common.copy': 'kama jo',
    'common.copied': 'kama jo!',
    'lan.title': 'musi lon kulupu linja',
    'lan.playerName': 'nimi sina',
    'lan.playerNamePlaceholder': 'jan musi',
    'lan.tabHost': 'open e tomo',
    'lan.tabJoin': 'kama tawa tomo',
    'lan.portLabel': 'nanpa lupa',
    'lan.createRoom': 'open e tomo',
    'lan.stopRoom': 'pini e tomo',
    'lan.waitingPeer': 'tomo li open — mi awen e jan ante…',
    'lan.yourAddresses': 'nanpa linja sina (o pana tawa jan pona)',
    'lan.copyAddress': 'kama jo e IP',
    'lan.copyLink': 'linja',
    'lan.noAddresses': 'nanpa IPv4 li lon ala. o lukin e Wi-Fi anu Radmin VPN.',
    'lan.radminHint': 'lon Radmin VPN anu Wi-Fi la jan pona li ken pana e nanpa IP (26.x.x.x:8765).',
    'lan.addressLabel': 'nanpa IP anu linja',
    'lan.addressPlaceholder': '26.12.34.56 anu 192.168.1.10:8765',
    'lan.connectBtn': 'linja',
    'lan.connecting': 'mi linja…',
    'lan.recentHosts': 'tomo pini',
    'lan.discoveredRooms': 'tomo lon Wi-Fi',
    'lan.scanBtn': 'alasa sin',
    'lan.scanning': 'mi alasa…',
    'lan.noRoomsFound': 'tomo ala li lon Wi-Fi. o pana e nanpa IP.',
    'lan.connectedTitle': 'linja li pona',
    'lan.connectedDesc': 'jan ante: {name}. musi li sama.',
    'lan.openBoard': 'tawa supa',
    'lan.modeTitle': 'musi linja',
    'lan.modeDesc': 'jan ante: {name}',
    'lan.statusConnected': 'lon linja',
    'lan.statusWaiting': 'awen',
    'lan.statusDisconnected': 'jan ante li weka',
    'lan.ping': '{ms} ms',
    'lan.drawOfferedSent': 'toki pi sama li tawa…',
    'lan.drawOfferedIncoming': 'jan ante li wile e sama',
    'lan.rematchOfferedSent': 'wile pi musi sin li tawa…',
    'lan.rematchOfferedIncoming': 'jan ante li wile e musi sin',
    'lan.errTimeout': 'tenpo awen li pini.',
    'lan.errConnectionFailed': 'linja li pakala. o lukin e IP e lupa e Radmin/Wi-Fi.',
    'lan.errMixedContent': 'ilo lukin li pini e ws:// lon HTTPS. o kepeken http:// anu APK.',
    'lan.errNoLocalServer': 'ilo lukin li wile e ilo npm run lan (anu o kepeken Android APK).',
    'lan.errInvalidAddress': 'nanpa IP li pakala. sama ni: 26.12.34.56.',
    'lan.errNoHost': 'tomo li open ala lon nanpa ni.',
    'lan.errRoomFull': 'jan tu li lon tomo ni.',
    'bar.more': 'ante',
    'bar.undo': 'weka',
    'bar.back': 'pini',
    'bar.forward': 'sinpin',
    'bar.start': 'open',
    'bar.end': 'pini',
    'bar.optionsTitle': 'nasin musi',
    'bar.review': 'lukin',
  },
} as const;

export type TranslationKey = keyof typeof UI_STRINGS.ru;

export function formatTemplate(
  template: string,
  vars?: Record<string, string | number>
): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    vars[key] !== undefined ? String(vars[key]) : `{${key}}`
  );
}

export function detectInitialLocale(navLang?: string): Locale {
  const raw = (navLang ?? '').trim().toLowerCase();
  if (raw.startsWith('uk')) return 'uk';
  if (raw.startsWith('ru')) return 'ru';
  if (raw.startsWith('tok')) return 'tok';
  return 'en';
}

interface BotTextBundle {
  name: string;
  bio: string;
  quote: string;
  styleName: string;
  traits: string[];
  reactions: Record<BotReactionEvent, string[]>;
}

const BOT_TRANSLATIONS: Record<
  Exclude<Locale, 'ru'>,
  Record<string, BotTextBundle>
> = {
  uk: {
    ant: {
      name: 'Мураха',
      bio: 'Несе першу-ліпшу пішакову фігуру до мурашника. Про правила чув краєм вуса.',
      quote: 'Цей пішак у 50 разів важчий за мене, але я його дотягну!',
      styleName: 'Пішаковий марафон',
      traits: ['Любить пішаків', 'Хаотичний'],
      reactions: {
        opening: ['Потягнув першого пішака в мурашник!'],
        botCapture: ['О, здобич! Несу до комори!'],
        botLostMajor: ['Ой, упустив велику фігуру… зате пішаки ще є!'],
        botCheck: ['Кусь за короля!'],
        playerCheck: ['Ай! Куди королю тікати?!'],
        botCastle: ['Заліз у хатку-мурашник!'],
        promotion: ['Дотягнув до 8-ї лінії! Тепер це величезний ферзь!'],
        win: ['Навіть король не встояв перед мурахою!'],
        loss: ['Ти сильніший… але я майже дотягнув того пішака!'],
        draw: ['Нічия! Втомилися обоє носити фігури.'],
      },
    },
    frog: {
      name: 'Жаба',
      bio: 'Стрибає конями куди очі бачать і квакає після кожної жертви ферзя.',
      quote: 'Ква! Бережи ферзя, я вже стрибаю на f7!',
      styleName: 'Стрибки конями',
      traits: ['Стрибає конями', 'Відчайдушна'],
      reactions: {
        opening: ['Ква! Зараз мої коні як пострибають!'],
        botCapture: ['Ква-ха-ха! Злизала фігуру з дошки!'],
        botLostMajor: ['Ква?! Віддала важливу фігуру за красиву позу!'],
        botCheck: ['Ква! Стрибок просто на короля!'],
        playerCheck: ['Ква-а! Мій король ледь не впав із латаття!'],
        botCastle: ['Стриб у хатку на рокіровку!'],
        promotion: ['Королівська жаба перетворюється на ферзя! Ква!'],
        win: ['Ква-перемога! Коні дострибали до мату!'],
        loss: ['Ква… гаразд, ти спіймав мене в сачок!'],
        draw: ['Болотна нічия — квакаємо внічию!'],
      },
    },
    martin: {
      name: 'Мартін',
      bio: 'Легенда для розминки. Обожнює віддавати фігури за гарний настрій.',
      quote: 'Привіт! Я Мартін. Обіцяю не ображатися, якщо обіграєш!',
      styleName: 'Дружня класика',
      traits: ['Простий стиль', 'Часто зіває'],
      reactions: {
        opening: ['Привіт! Зіграємо спокійну партію для розминки.'],
        botCapture: ['Ого, цю фігуру я забираю з радістю!'],
        botLostMajor: ['Ой-ой, здається, я зівав… ну нічого, бувало й гірше!'],
        botCheck: ['О, шах! Випадково, але приємно.'],
        playerCheck: ['Ох, шах! Зараз знайду, куди сховатися.'],
        botCastle: ['Сховаю короля в безпеку — так спокійніше.'],
        promotion: ['Дійшов пішак! Ура, новий ферзь!'],
        win: ['Оце так! Сьогодні Мартін в ударі!'],
        loss: ['Чудова гра! Ти мене впевнено переграв.'],
        draw: ['Нічия — гарна партія з обох сторін!'],
      },
    },
    cat: {
      name: 'Кіт на клавіатурі',
      bio: 'Ходить лапами по дошці, але інколи випадково ставить хитру виделку.',
      quote: 'Мррр… ой, я випадково натиснув лапою на ферзя.',
      styleName: 'Випадкові наскоки',
      traits: ['Гострі виделки', 'Непередбачуваний'],
      reactions: {
        opening: ['Няв! Наступив лапою на край клавіатури…'],
        botCapture: ['Цап! Це тепер моя іграшка!'],
        botLostMajor: ['Шшш! Ти навіщо мою улюблену фігуру забрав?!'],
        botCheck: ['Кусь! Королю час рухатися!'],
        playerCheck: ['НЯВ! Прибери шахи від мого кота!'],
        botCastle: ['Згорнувся клубочком на краю дошки.'],
        promotion: ['Ферзь із кігтями! Обережно!'],
        win: ['Мур-мур! Кіт на клавіатурі знову затягнув!'],
        loss: ['Гаразд… піду спати прямо на дошці.'],
        draw: ['Нічия! Обоє втомилися бігати за пішаками.'],
      },
    },
    hacker: {
      name: 'Хакер',
      bio: 'Вдає, ніби зламав дебютну книгу, але на тактиці все ще палиться.',
      quote: 'Підключаюся до дебютної бази… стоп, я зівав туру?',
      styleName: 'Гамбітні скрипти',
      traits: ['Гамбіти', 'Гостра тактика'],
      reactions: {
        opening: ['Завантажую гамбітний експлойт…'],
        botCapture: ['Патч встановлено: фігуру видалено з пам’яті.'],
        botLostMajor: ['Stack overflow! Моя тактика щойно впала…'],
        botCheck: ['Ping короля: знайдено вразливість!'],
        playerCheck: ['Попередження: вхідний шах! Шукаю обхід…'],
        botCastle: ['Увімкнув фаєрвол навколо короля.'],
        promotion: ['Root-права отримано: пішак став ферзем!'],
        win: ['Систему зламано. Мат!'],
        loss: ['Ти обійшов мій дебютний експлойт. Респект.'],
        draw: ['Deadlock — нічия за протоколом.'],
      },
    },
    grandpa: {
      name: 'Дід у дворі',
      bio: 'Сорок років грає в парку на лавці. Безжально ловить у пастки.',
      quote: 'Сідай, онучку, зараз покажу, як у парку грають.',
      styleName: 'Паркова школа',
      traits: ['Пастки', 'Міцний позиційник'],
      reactions: {
        opening: ['Сідай, онучку, зараз поставимо стару паркову схему.'],
        botCapture: ['А ось і пастка зачинилася, голубе!'],
        botLostMajor: ['Ех, спритно! Доведеться окуляри поправити…'],
        botCheck: ['Отакої! Шах тобі на лавочці!'],
        playerCheck: ['Хитрий який! Добре, відійдемо королем.'],
        botCastle: ['Короля за пазуху, туру в роботу.'],
        promotion: ['Ось і дійшла піхота до пенсії — стала ферзем!'],
        win: ['Сорок років у парку дарма не минули!'],
        loss: ['Молодець, онучку! Міцно зіграв, тисну руку.'],
        draw: ['Бойова нічия — гідно на лавці зіграли.'],
      },
    },
    tal: {
      name: 'Михайло Таль',
      bio: 'Ризький чарівник: жертвує фігури заради шаленої атаки на короля.',
      quote: 'Треба завести суперника у темний ліс, де 2×2=5.',
      styleName: 'Ураганні жертви',
      traits: ['Атака на короля', 'Жертви й шахи'],
      reactions: {
        opening: ['Заведу-но я тебе у темний ліс, де 2×2=5!'],
        botCapture: ['Вирубую захист на королівському фланзі!'],
        botLostMajor: ['Матеріал? На дошці важливіші ініціатива і темпи!'],
        botCheck: ['Шах! Усі фігури вже летять до твого короля!'],
        playerCheck: ['Гостра контратака — ось це справжні шахи!'],
        botCastle: ['Сховав короля — тепер уся армія в атаку!'],
        promotion: ['Друга королева на дошці! Штурм триває!'],
        win: ['Магія комбінації! Темний ліс виявився непрохідним.'],
        loss: ['Ти витримав мій штурм і загасив тактику. Браво!'],
        draw: ['Божевільна партія завершилася миром!'],
      },
    },
    fischer: {
      name: 'Боббі Фішер',
      bio: 'Кришталева ясність, ідеальна геометрія дошки й безжальний ендшпіль.',
      quote: 'Жодної метушні — лише точні ходи та чиста логіка.',
      styleName: 'Геометрія та 1. e4',
      traits: ['Грає 1. e4', 'Слони й точність'],
      reactions: {
        opening: ['1. e4 — перевірено часом.'],
        botCapture: ['Чистий розрахунок: забираю без компенсації.'],
        botLostMajor: ['Це було неточно з мого боку… визнаю.'],
        botCheck: ['Шах. Форсована лінія.'],
        playerCheck: ['Цікавий ресурс. Перевіряємо точну відповідь.'],
        botCastle: ['Завершили розвиток, з’єднуємо тури.'],
        promotion: ['Пішак-кандидат завершив маршрут.'],
        win: ['Жодної метушні — лише точні ходи.'],
        loss: ['Ти переграв мене в чистому розрахунку.'],
        draw: ['Позицію повністю вичерпано — точна нічия.'],
      },
    },
    nakamura: {
      name: 'Хікару Накамура',
      bio: 'Блискавична тактика, гострі бокові лінії та нищівний бліц.',
      quote: 'Ворушись швидше! Я вже порахував на 8 ходів уперед.',
      styleName: 'Блискавичний бліц',
      traits: ['Швидкий темп', 'Гостра тактика'],
      reactions: {
        opening: ['Погнали в кулю! Встигнеш за моїм темпом?'],
        botCapture: ['Бам! Премув зайшов ідеально!'],
        botLostMajor: ['Чат, ну як я це зівав?! Відкочуємося…'],
        botCheck: ['Шах! Думай швидше, я вже на 5 ходів далі!'],
        playerCheck: ['Добре-добре, відходимо миттєво.'],
        botCastle: ['Рокіровка за частки секунди.'],
        promotion: ['Новий ферзь! Закриваємо партію на швидкості.'],
        win: ['Легко! На швидкості мене не спіймати.'],
        loss: ['Окей, чат, це була чиста гра з твого боку!'],
        draw: ['Нічия у бліці — давай одразу реванш!'],
      },
    },
    magnus: {
      name: 'Магнус Карлсен',
      bio: 'Витискає перемогу з рівних позицій і не залишає шансів в ендшпілі.',
      quote: 'Рівний ендшпіль? Чудово, отже я вже виграв.',
      styleName: 'Ендшпільний удав',
      traits: ['Тисне ендшпіль', 'Спрощення у плюсі'],
      reactions: {
        opening: ['Не обов’язково вигравати в дебюті — просто отримаємо гру.'],
        botCapture: ['Потроху спрощуємо позицію на мою користь.'],
        botLostMajor: ['Неприємно… доведеться викручуватися в захисті.'],
        botCheck: ['Акуратний шах, щоб погіршити твою координацію.'],
        playerCheck: ['Без паніки — король усе одно ближче до центру.'],
        botCastle: ['Король у порядку, далі будемо потроху тиснути.'],
        promotion: ['Ось до чого вела вся ця ендшпільна робота.'],
        win: ['Казав же: рівний ендшпіль — чудовий шанс для мене.'],
        loss: ['Потужна гра! Сьогодні ти переграв навіть мене.'],
        draw: ['Наполегливий захист, нічия цілком закономірна.'],
      },
    },
    'stockfish-max': {
      name: 'Stockfish 19',
      bio: 'Холодний кремнієвий розрахунок без обмежень сили.',
      quote: 'Глибина 19. Оцінка +0.00. Спробуй мене здивувати.',
      styleName: 'Чистий розрахунок',
      traits: ['Макс. точність', 'Без компромісів'],
      reactions: {
        opening: ['Ініціалізація дерева пошуку. Оцінка близька до 0.00.'],
        botCapture: ['Оцінка зросла. Матеріал зафіксовано.'],
        botLostMajor: ['Виявлено рідкісну контратаку суперника.'],
        botCheck: ['Форсований шах у головній лінії.'],
        playerCheck: ['Перевірка гілки після шаха.'],
        botCastle: ['Безпеку короля оптимізовано.'],
        promotion: ['Перетворення пішака. Вирішальна перевага.'],
        win: ['Мат знайдено. Партію завершено.'],
        loss: ['Аномалія: знайдено сильнішу послідовність суперника.'],
        draw: ['Оцінка 0.00. Вимушена нічия.'],
      },
    },
    custom: {
      name: 'Stockfish',
      bio: 'Налаштований рівень сили від 300 до 3000 Ело.',
      quote: 'Вистав будь-який рейтинг від 300 до 3000 Ело — зіграємо на рівних.',
      styleName: 'Налаштований баланс',
      traits: ['Збалансований', 'Точний Ело'],
      reactions: {
        opening: ['Параметри рейтингу виставлено. Хай щастить!'],
        botCapture: ['Вдалий тактичний розмін.'],
        botLostMajor: ['Гарна комбінація — забираєш перевагу!'],
        botCheck: ['Шах!'],
        playerCheck: ['Точний шах, шукаємо захист.'],
        botCastle: ['Зміцнюю позицію короля.'],
        promotion: ['Пішак перетворюється на ферзя!'],
        win: ['Мат! Зіграємо ще на новому рейтингу?'],
        loss: ['Чудова перемога! Час підіймати рейтинг бота.'],
        draw: ['Рівна боротьба — нічия.'],
      },
    },
  },

  en: {
    ant: {
      name: 'Ant',
      bio: 'Hauls the very first pawn back to the anthill. Only barely heard the rules.',
      quote: 'This pawn weighs 50x more than me, but I am carrying it anyway!',
      styleName: 'Pawn Parade',
      traits: ['Loves pawns', 'Chaotic'],
      reactions: {
        opening: ['Hauling the first pawn straight to the anthill!'],
        botCapture: ['Ooh, loot! Carrying it back to the nest!'],
        botLostMajor: ['Oops, dropped a big piece… plenty of pawns left!'],
        botCheck: ['Nibble check on your king!'],
        playerCheck: ['Yikes! Where does my king hide?!'],
        botCastle: ['Tucked safely inside the anthill!'],
        promotion: ['Carried it all the way to the 8th rank! Giant queen!'],
        win: ['Even a king could not stop one determined ant!'],
        loss: ['You are stronger… but I nearly delivered that pawn!'],
        draw: ['Draw! We both got tired hauling pieces.'],
      },
    },
    frog: {
      name: 'Frog',
      bio: 'Hops knights wherever the wind blows and ribbits after every queen blunder.',
      quote: 'Ribbit! Guard your queen, I am already leaping toward f7!',
      styleName: 'Knight Leaps',
      traits: ['Hops knights', 'Reckless'],
      reactions: {
        opening: ['Ribbit! Watch these knights start hopping!'],
        botCapture: ['Ribbit-ha! Snatched a piece right off the lily pad!'],
        botLostMajor: ['Ribbit?! Sacrificed a major piece for style points!'],
        botCheck: ['Ribbit! Jumping straight at your king!'],
        playerCheck: ['Croak! My king nearly slipped off the leaf!'],
        botCastle: ['Hop-hop into castling safety!'],
        promotion: ['Frog royalty promotes into a queen! Ribbit!'],
        win: ['Ribbit victory! My knights hopped straight into mate!'],
        loss: ['Ribbit… alright, you caught me in the net!'],
        draw: ['Swamp draw — sharing the pond peacefully!'],
      },
    },
    martin: {
      name: 'Martin',
      bio: 'Warm-up legend. Loves giving away pieces just for good vibes.',
      quote: 'Hi! I am Martin. Promise I will not be upset if you beat me!',
      styleName: 'Friendly Classics',
      traits: ['Simple style', 'Friendly blunders'],
      reactions: {
        opening: ['Hey there! Let us have a relaxed warm-up game.'],
        botCapture: ['Oh nice, I will happily take that piece!'],
        botLostMajor: ['Whoops, looks like I blundered… all good!'],
        botCheck: ['Oh, check! Happy accident!'],
        playerCheck: ['Uh oh, check! Let me find a safe square.'],
        botCastle: ['Tucking my king away — feels much safer.'],
        promotion: ['My pawn made it! Hello, brand new queen!'],
        win: ['Wait, I won?! Martin is on fire today!'],
        loss: ['Great game! You outplayed me cleanly.'],
        draw: ['A friendly draw — well played on both sides!'],
      },
    },
    cat: {
      name: 'Keyboard Cat',
      bio: 'Walks paws over the board, yet somehow lands sneaky forks.',
      quote: 'Purrr… oops, my paw accidentally stepped on the queen.',
      styleName: 'Paw Swipes',
      traits: ['Sneaky forks', 'Unpredictable'],
      reactions: {
        opening: ['Meow! Just stepped on the corner of the keyboard…'],
        botCapture: ['Yoink! That piece is my new chew toy!'],
        botLostMajor: ['Hiss! Why did you take my shiny piece?!'],
        botCheck: ['Bite! Time for your king to scurry!'],
        playerCheck: ['MEOW! Stop checking this poor cat!'],
        botCastle: ['Curled up into a cozy ball on the back rank.'],
        promotion: ['A queen with sharp claws! Watch out!'],
        win: ['Purr-fect! Keyboard Cat wins again!'],
        loss: ['Fine… going back to sleep right on top of the board.'],
        draw: ['Draw! Too sleepy to chase pawns anymore.'],
      },
    },
    hacker: {
      name: 'Hacker',
      bio: 'Pretends to have cracked the opening book, but still slips on tactics.',
      quote: 'Connecting to opening DB… wait, did I just hang a rook?',
      styleName: 'Gambit Scripts',
      traits: ['Gambits', 'Sharp tactics'],
      reactions: {
        opening: ['Loading opening gambit exploit…'],
        botCapture: ['Patch applied: piece purged from memory.'],
        botLostMajor: ['Stack overflow! My tactical script just crashed…'],
        botCheck: ['King pinged: critical vulnerability found!'],
        playerCheck: ['Alert: incoming check! Searching for workaround…'],
        botCastle: ['Firewall deployed around the king.'],
        promotion: ['Root access granted: pawn promoted to queen!'],
        win: ['System compromised. Checkmate!'],
        loss: ['You bypassed my opening exploit. Respect.'],
        draw: ['Deadlock reached — draw by protocol.'],
      },
    },
    grandpa: {
      name: 'Park Grandpa',
      bio: 'Forty years on the neighborhood park bench. Merciless with sneaky traps.',
      quote: 'Sit down, kiddo — let me show you old-school park chess.',
      styleName: 'Park School',
      traits: ['Clever traps', 'Solid positional'],
      reactions: {
        opening: ['Pull up a chair — time for a classic bench setup.'],
        botCapture: ['Trap snapped shut just like back in the park!'],
        botLostMajor: ['Sharp move! Better adjust my reading glasses…'],
        botCheck: ['Aha! A sly bench check for you!'],
        playerCheck: ['Crafty kid! Alright, stepping aside with the king.'],
        botCastle: ['King tucked away, rook ready to join the fun.'],
        promotion: ['Old infantry made it all the way to queen!'],
        win: ['Forty years in the park still counts for something!'],
        loss: ['Well played, youngster! Solid chess, I tip my cap.'],
        draw: ['Fighting draw — a worthy park bench battle.'],
      },
    },
    tal: {
      name: 'Mikhail Tal',
      bio: 'The Magician from Riga: sacrifices pieces for wild king hunts.',
      quote: 'You must take your opponent into a deep dark forest where 2+2=5.',
      styleName: 'Storm Sacrifices',
      traits: ['King attacks', 'Sacrifices & checks'],
      reactions: {
        opening: ['Come with me into a dark forest where 2+2=5!'],
        botCapture: ['Tearing down the defenders around your king!'],
        botLostMajor: ['Material? Initiative and tempo matter far more!'],
        botCheck: ['Check! Every piece is flying straight at your king!'],
        playerCheck: ['A sharp counterattack — now this is real chess!'],
        botCastle: ['King is safe — unleash the entire army!'],
        promotion: ['A second queen enters the storm!'],
        win: ['Tactical magic! No escape from the dark forest.'],
        loss: ['You weathered my storm and neutralized the tactics. Bravo!'],
        draw: ['A wild rollercoaster ends in peaceful equilibrium!'],
      },
    },
    fischer: {
      name: 'Bobby Fischer',
      bio: 'Crystal clarity, pure board geometry, and ruthless endgame precision.',
      quote: 'No clutter — only accurate moves and pure logic.',
      styleName: 'Geometry & 1. e4',
      traits: ['Plays 1. e4', 'Bishops & precision'],
      reactions: {
        opening: ['1. e4 — best by test.'],
        botCapture: ['Clean calculation: winning material cleanly.'],
        botLostMajor: ['Inaccurate on my part… I admit it.'],
        botCheck: ['Check. Forced sequence.'],
        playerCheck: ['Interesting resource. Checking the exact reply.'],
        botCastle: ['Development complete, rooks connected.'],
        promotion: ['Passed pawn completes the march.'],
        win: ['No clutter — just accurate moves.'],
        loss: ['You outcalculated me cleanly.'],
        draw: ['Position completely exhausted — a precise draw.'],
      },
    },
    nakamura: {
      name: 'Hikaru Nakamura',
      bio: 'Lightning tactics, tricky sidelines, and lethal bullet speed.',
      quote: 'Pick up the pace! I already calculated 8 moves ahead.',
      styleName: 'Bullet Speed',
      traits: ['Fast pace', 'Sharp tactics'],
      reactions: {
        opening: ['Alright, bullet mode on — try keeping up!'],
        botCapture: ['Boom! That premove landed cleanly!'],
        botLostMajor: ['Chat, how did I miss that?! Resetting…'],
        botCheck: ['Check! Move faster, I am five moves ahead!'],
        playerCheck: ['Okay okay, stepping right out instantly.'],
        botCastle: ['Castled in a split second.'],
        promotion: ['New queen on the board! Closing this out fast.'],
        win: ['Easy! Cannot catch me at this speed.'],
        loss: ['Okay chat, clean game from your side!'],
        draw: ['Blitz draw — hit rematch right now!'],
      },
    },
    magnus: {
      name: 'Magnus Carlsen',
      bio: 'Squeezes water from stone in equal positions and crushes endgames.',
      quote: 'An equal endgame? Great — that means I am already winning.',
      styleName: 'Endgame Squeeze',
      traits: ['Endgame pressure', 'Simplifies ahead'],
      reactions: {
        opening: ['No need to win in the opening — let us just play chess.'],
        botCapture: ['Gradually simplifying the position in my favor.'],
        botLostMajor: ['Annoying… time to dig deep in defense.'],
        botCheck: ['A subtle check to disrupt your coordination.'],
        playerCheck: ['No panic — my king belongs near the center anyway.'],
        botCastle: ['King is fine, now we slowly apply pressure.'],
        promotion: ['Every bit of endgame technique led right here.'],
        win: ['Told you: an equal endgame is a great chance for me.'],
        loss: ['Impressive chess! You outplayed even me today.'],
        draw: ['Stubborn defense — a fair draw.'],
      },
    },
    'stockfish-max': {
      name: 'Stockfish 19',
      bio: 'Cold silicon calculation with zero strength handicaps.',
      quote: 'Depth 19. Eval +0.00. Try to surprise me.',
      styleName: 'Pure Engine',
      traits: ['Max accuracy', 'No compromises'],
      reactions: {
        opening: ['Search tree initialized. Evaluation near 0.00.'],
        botCapture: ['Evaluation increased. Material secured.'],
        botLostMajor: ['Rare counter-tactical line detected.'],
        botCheck: ['Forced check in principal variation.'],
        playerCheck: ['Re-evaluating branches after check.'],
        botCastle: ['King safety metric optimized.'],
        promotion: ['Pawn promoted. Decisive advantage.'],
        win: ['Checkmate found. Game terminated.'],
        loss: ['Anomaly: stronger opponent sequence found.'],
        draw: ['Eval 0.00. Forced draw.'],
      },
    },
    custom: {
      name: 'Stockfish',
      bio: 'Custom strength calibrated from 300 to 3000 Elo.',
      quote: 'Set any Elo rating from 300 to 3000 — let us play evenly.',
      styleName: 'Custom Balance',
      traits: ['Balanced play', 'Custom Elo'],
      reactions: {
        opening: ['Target rating locked in. Good luck!'],
        botCapture: ['Clean tactical exchange.'],
        botLostMajor: ['Nice combination — you take the edge!'],
        botCheck: ['Check!'],
        playerCheck: ['Accurate check, looking for defense.'],
        botCastle: ['Securing the king.'],
        promotion: ['Pawn promotes into a queen!'],
        win: ['Checkmate! Want to adjust the rating and go again?'],
        loss: ['Great win! Time to raise the bot rating.'],
        draw: ['Evenly fought draw.'],
      },
    },
  },

  tok: {
    ant: {
      name: 'pipi lili',
      bio: 'ona li jo e jan lili wan li tawa tomo pipi. ona li sona lili e nasin musi.',
      quote: 'jan lili ni li suli mute tawa mi, taso mi jo e ona!',
      styleName: 'tawa pi jan lili',
      traits: ['olin e jan lili', 'nasin nasa'],
      reactions: {
        opening: ['mi jo e jan lili wan tawa tomo pipi mi!'],
        botCapture: ['pona! mi kama jo e ijo ni!'],
        botLostMajor: ['ike a! ijo mi li weka… taso jan lili mute li awen!'],
        botCheck: ['mi utala e jan lawa sina!'],
        playerCheck: ['pakala! jan lawa mi li tawa seme?!'],
        botCastle: ['mi tawa insa tomo pipi!'],
        promotion: ['jan lili mi li pini e nasin! ona li kama jan lawa meli!'],
        win: ['pipi lili li anpa e jan lawa!'],
        loss: ['sina wawa mute… taso mi poka pini e tawa!'],
        draw: ['jan ala li anpa! mi tu li lape.'],
      },
    },
    frog: {
      name: 'akesi laso',
      bio: 'ona li tawa nasa kepeken soweli tawa li mu musi lon tenpo ale.',
      quote: 'mu! o lukin e jan lawa meli sina — mi tawa ma f7!',
      styleName: 'tawa pi soweli tawa',
      traits: ['soweli li tawa mute', 'pilin wawa'],
      reactions: {
        opening: ['mu! soweli mi li tawa sewi lon supa!'],
        botCapture: ['mu-ha-ha! mi moku e ijo sina!'],
        botLostMajor: ['mu?! mi pana e ijo suli tawa musi taso!'],
        botCheck: ['mu! tawa suli tawa jan lawa!'],
        playerCheck: ['mu-a! jan lawa mi li wile weka!'],
        botCastle: ['tawa insa tomo! mu!'],
        promotion: ['akesi laso li kama jan lawa meli! mu!'],
        win: ['pona pi akesi laso! soweli mi li pini e musi!'],
        loss: ['mu… pona, sina kama jo e mi!'],
        draw: ['telo li pona — jan ala li anpa!'],
      },
    },
    martin: {
      name: 'jan Matin',
      bio: 'jan pona tawa open musi. ona li pana e ijo ona tan pilin pona.',
      quote: 'toki! mi jan Matin. sina anpa e mi la mi pilin pona kin!',
      styleName: 'nasin pona lili',
      traits: ['nasin pi ike ala', 'pakala mute'],
      reactions: {
        opening: ['toki! mi tu o musi pona lon tenpo ni.'],
        botCapture: ['pona a! mi kama jo e ijo ni!'],
        botLostMajor: ['pakala lili! mi lukin ala e tawa ni… ike ala!'],
        botCheck: ['o lukin! mi pana e utala tawa jan lawa!'],
        playerCheck: ['o! jan lawa mi li wile tawa poka ante.'],
        botCastle: ['mi awen e jan lawa lon tomo — ni li pona.'],
        promotion: ['jan lili li kama jan lawa meli!'],
        win: ['wa! tenpo ni la jan Matin li wawa!'],
        loss: ['musi pona mute! sina sona suli!'],
        draw: ['pona! musi ni li pona tawa mi tu!'],
      },
    },
    cat: {
      name: 'soweli pi ilo sitelen',
      bio: 'noka ona li tawa lon supa, taso tenpo la ona li alasa e pakala suli.',
      quote: 'mijow… ike, noka mi li luka e jan lawa meli.',
      styleName: 'luka soweli',
      traits: ['utala tu', 'sona ala e tawa'],
      reactions: {
        opening: ['mijow! noka mi li luka e ilo sitelen…'],
        botCapture: ['luka wawa! ijo ni li musi sin mi!'],
        botLostMajor: ['ike a! tan seme la sina jo e ijo olin mi?!'],
        botCheck: ['mijow! jan lawa o tawa!'],
        playerCheck: ['MIJOW! o utala ala e soweli mi!'],
        botCastle: ['mi lape lili lon poka supa.'],
        promotion: ['jan lawa meli pi noka wawa!'],
        win: ['mijow pona! soweli li anpa sin!'],
        loss: ['pona… mi tawa lape lon supa.'],
        draw: ['musi li pini pi anpa ala! mi wile lape.'],
      },
    },
    hacker: {
      name: 'jan pi ilo sona',
      bio: 'ona li toki e ni: mi pakala e lipu sona, taso ona li pakala kin.',
      quote: 'mi open e lipu sona… o awen, tomo awen mi li weka ala weka?',
      styleName: 'ilo pakala',
      traits: ['pana open', 'utala wawa'],
      reactions: {
        opening: ['mi pana e ilo open wawa…'],
        botCapture: ['mi weka e ijo sina tan ilo sona.'],
        botLostMajor: ['pakala ilo! nasin mi li kama ike…'],
        botCheck: ['mi lukin e lupa lon tomo pi jan lawa sina!'],
        playerCheck: ['sona ike: utala li kama tawa jan lawa!'],
        botCastle: ['mi pali e sinpin awen tawa jan lawa.'],
        promotion: ['wawa suli! jan lili li kama jan lawa meli!'],
        win: ['ilo sina li pini! mi anpa e sina!'],
        loss: ['sina tawa sewi tan ilo mi. pona!'],
        draw: ['ilo tu li awen — jan ala li anpa.'],
      },
    },
    grandpa: {
      name: 'jan majuna pi ma kasi',
      bio: 'tenpo sike mute la ona li musi lon ma kasi. ona li jo e nasin len.',
      quote: 'o kama lon poka mi, jan lili — mi pana e sona musi majuna.',
      styleName: 'sona majuna',
      traits: ['nasin len', 'awen wawa'],
      reactions: {
        opening: ['o kama, mi kepeken nasin majuna pi ma kasi.'],
        botCapture: ['pona! sina kama insa e nasin len mi!'],
        botLostMajor: ['wawa a! mi o lukin pona kepeken ilo lukin…'],
        botCheck: ['o lukin! utala majuna tawa jan lawa!'],
        playerCheck: ['sina sona mute! mi tawa e jan lawa.'],
        botCastle: ['jan lawa li insa tomo, tomo awen li kama!'],
        promotion: ['jan lili majuna li kama jan lawa meli!'],
        win: ['sona majuna pi ma kasi li awen wawa!'],
        loss: ['pona mute, jan lili! sina musi wawa!'],
        draw: ['musi pona lon ma kasi — jan ala li anpa.'],
      },
    },
    tal: {
      name: 'jan Ta',
      bio: 'jan sona pi ma Lika: ona li pana e ijo tawa utala suli pi jan lawa.',
      quote: 'mi tawa e sina insa ma kasi pimeja pi nasin nasa!',
      styleName: 'utala kon wawa',
      traits: ['utala jan lawa', 'pana ijo & utala'],
      reactions: {
        opening: ['o kama insa ma kasi pimeja ni!'],
        botCapture: ['mi pakala e sinpin pi jan lawa sina!'],
        botLostMajor: ['nanpa ijo li suli ala — wawa tawa li suli!'],
        botCheck: ['utala! ijo mi ale li tawa jan lawa sina!'],
        playerCheck: ['utala pona! musi ni li seli mute!'],
        botCastle: ['jan lawa li awen — kulupu ale o utala!'],
        promotion: ['jan lawa meli nanpa tu li kama utala!'],
        win: ['sona musi wawa! ma pimeja li anpa e sina.'],
        loss: ['sina awen pona lon utala suli mi. pona mute!'],
        draw: ['utala seli li pini pona!'],
      },
    },
    fischer: {
      name: 'jan Pise',
      bio: 'sona kiwen, nasin supa pona, en pini musi pi pakala ala.',
      quote: 'ike ala — tawa pona en sona kiwen taso.',
      styleName: 'sona & 1. e4',
      traits: ['open 1. e4', 'jan sona & pona'],
      reactions: {
        opening: ['1. e4 — nasin pona nanpa wan.'],
        botCapture: ['sona kiwen: mi jo e ijo sina.'],
        botLostMajor: ['tawa mi ni li ike lili… mi sona.'],
        botCheck: ['utala. nasin li wan taso.'],
        playerCheck: ['tawa pona. mi lukin e nasin awen.'],
        botCastle: ['tomo awen tu li lukin e ona tu.'],
        promotion: ['jan lili li pini e nasin ona.'],
        win: ['tawa pona en sona kiwen taso.'],
        loss: ['sina lukin wawa lon tenpo ni.'],
        draw: ['supa li jo ala e nasin sin — pini pona.'],
      },
    },
    nakamura: {
      name: 'jan Nakamura',
      bio: 'tawa wawa mute, nasin poka, en utala tenpo lili.',
      quote: 'o tawa wawa! mi lukin e tawa 8 lon tenpo pini!',
      styleName: 'tenpo wawa',
      traits: ['tawa wawa', 'utala lili'],
      reactions: {
        opening: ['pona! o tawa wawa lon musi tenpo lili!'],
        botCapture: ['pum! mi tawa mute li jo e ijo!'],
        botLostMajor: ['o kulupu, mi lukin ala e ni tan seme?!'],
        botCheck: ['utala! o tawa wawa, mi lon tenpo kama!'],
        playerCheck: ['pona-pona, mi tawa lon tenpo lili.'],
        botCastle: ['tomo pi jan lawa lon tenpo lili.'],
        promotion: ['jan lawa meli sin! pini wawa!'],
        win: ['pona mute! sina ken ala tawa sama mi!'],
        loss: ['pona, sina musi wawa mute!'],
        draw: ['jan ala li anpa — o musi sin lon tenpo ni!'],
      },
    },
    magnus: {
      name: 'jan Manu',
      bio: 'ona li kama e anpa tan supa sama li wawa suli lon pini musi.',
      quote: 'supa pini li sama anu seme? pona — mi kama anpa e sina.',
      styleName: 'wawa pi pini musi',
      traits: ['wawa pini', 'weka ijo lon pona'],
      reactions: {
        opening: ['mi wile ala anpa lon open — mi tu o musi taso.'],
        botCapture: ['mi lili e ijo lon supa tawa pona mi.'],
        botLostMajor: ['ike… tenpo ni la mi o awen wawa.'],
        botCheck: ['utala lili tawa pakala e kulupu sina.'],
        playerCheck: ['pilin ike ala — jan lawa mi li tawa insa.'],
        botCastle: ['jan lawa li pona, tenpo kama la mi wawa.'],
        promotion: ['pali ale mi lon pini musi li pana e ni.'],
        win: ['mi toki e ni: pini musi sama li pona tawa mi.'],
        loss: ['musi suli a! tenpo ni la sina anpa e mi.'],
        draw: ['awen sina li wawa — pini sama li pona.'],
      },
    },
    'stockfish-max': {
      name: 'ilo Tokipisi 19',
      bio: 'sona ilo lete pi pakala ala.',
      quote: 'lukin 19. nanpa +0.00. o lukin ante e mi.',
      styleName: 'sona ilo taso',
      traits: ['pona nanpa wan', 'awen ala'],
      reactions: {
        opening: ['ilo sona li open. nanpa li poka 0.00.'],
        botCapture: ['nanpa wawa li kama suli.'],
        botLostMajor: ['mi lukin e nasin utala sin tan sina.'],
        botCheck: ['utala kiwen lon nasin nanpa wan.'],
        playerCheck: ['mi lukin e nasin sin tan utala.'],
        botCastle: ['jan lawa li lon ma awen nanpa wan.'],
        promotion: ['jan lili li kama jan lawa meli. wawa suli.'],
        win: ['mi lukin e pini anpa. musi li pini.'],
        loss: ['nasa: sina lukin e nasin wawa mute.'],
        draw: ['nanpa 0.00. jan ala li anpa.'],
      },
    },
    custom: {
      name: 'Stockfish',
      bio: 'wawa pi nanpa Elow 300 tawa 3000.',
      quote: 'o pana e nanpa Elow 300 tawa 3000 — mi tu o musi sama.',
      styleName: 'wawa pi wile sina',
      traits: ['pona sama', 'nanpa sina'],
      reactions: {
        opening: ['nanpa wawa li lon. musi pona!'],
        botCapture: ['mi jo e ijo kepeken nasin pona.'],
        botLostMajor: ['tawa pona sina! sina jo e wawa!'],
        botCheck: ['utala!'],
        playerCheck: ['utala pona. mi alasa e awen.'],
        botCastle: ['mi awen e jan lawa.'],
        promotion: ['jan lili li kama jan lawa meli!'],
        win: ['mi anpa e sina! o musi sin lon nanpa ante?'],
        loss: ['sina anpa! o suli e nanpa wawa ilo.'],
        draw: ['musi sama — jan ala li anpa.'],
      },
    },
  },
};

export function localizeBot(
  bot: BotProfile,
  locale: Locale
): {
  name: string;
  bio: string;
  quote: string;
  styleName: string;
  traits: string[];
} {
  if (locale === 'ru') {
    const p = getBotPersonality(bot.id);
    return {
      name: bot.name,
      bio: bot.bio,
      quote: bot.quote,
      styleName: p.styleName,
      traits: p.traits,
    };
  }
  const bundle =
    BOT_TRANSLATIONS[locale][bot.id] ?? BOT_TRANSLATIONS[locale].custom;
  if (bot.isCustom) {
    return {
      ...bundle,
      bio: localizeEloDescription(bot.elo, locale),
    };
  }
  return {
    name: bundle.name,
    bio: bundle.bio,
    quote: bundle.quote,
    styleName: bundle.styleName,
    traits: bundle.traits,
  };
}

export function localizeBotReaction(
  botId: string,
  event: BotReactionEvent,
  locale: Locale,
  variant = 0
): string {
  if (locale === 'ru') {
    const lines = getBotPersonality(botId).reactions[event];
    if (!lines || lines.length === 0) return '';
    return lines[Math.abs(variant) % lines.length];
  }
  const bundle =
    BOT_TRANSLATIONS[locale][botId] ?? BOT_TRANSLATIONS[locale].custom;
  const lines = bundle.reactions[event];
  if (!lines || lines.length === 0) return '';
  return lines[Math.abs(variant) % lines.length];
}

const TIER_LABELS: Record<Locale, Record<BotTierId, string>> = {
  ru: {
    beginner: 'Новички',
    casual: 'Любители',
    club: 'Клуб',
    master: 'Легенды и элита',
  },
  uk: {
    beginner: 'Новачки',
    casual: 'Аматори',
    club: 'Клуб',
    master: 'Легенди й еліта',
  },
  en: {
    beginner: 'Beginners',
    casual: 'Casual',
    club: 'Club Players',
    master: 'Legends & Masters',
  },
  tok: {
    beginner: 'jan sin',
    casual: 'jan musi',
    club: 'kulupu musi',
    master: 'jan wawa mute',
  },
};

export function localizeTierLabel(tierId: BotTierId, locale: Locale): string {
  return TIER_LABELS[locale][tierId];
}

export function localizeBotCount(count: number, locale: Locale): string {
  if (locale === 'ru') {
    if (count === 1) return '1 бот';
    if (count >= 2 && count <= 4) return `${count} бота`;
    return `${count} ботов`;
  }
  if (locale === 'uk') {
    if (count === 1) return '1 бот';
    if (count >= 2 && count <= 4) return `${count} боти`;
    return `${count} ботів`;
  }
  if (locale === 'tok') {
    return `ilo ${count}`;
  }
  return count === 1 ? '1 bot' : `${count} bots`;
}

export function localizeGameStatus(
  status: GameStatusInfo,
  locale: Locale
): string {
  if (locale === 'ru') return status.label;

  const winnerWord =
    status.winner === 'w'
      ? UI_STRINGS[locale]['common.white']
      : UI_STRINGS[locale]['common.black'];

  if (locale === 'uk') {
    switch (status.status) {
      case 'checkmate':
        return `Мат! Перемога: ${winnerWord}`;
      case 'resigned':
        return `Здача — перемога: ${winnerWord}`;
      case 'timeout':
        return `Час вийшов — перемога: ${winnerWord}`;
      case 'stalemate':
        return 'Пат — нічия';
      case 'draw_repetition':
        return 'Нічия (триразове повторення)';
      case 'draw_fifty':
        return 'Нічия (правило 50 ходів)';
      case 'draw_insufficient':
        return 'Нічия (недостатньо матеріалу)';
      case 'draw_other':
        return 'Нічия';
      case 'draw_agreed':
        return 'Нічия за згодою';
      case 'playing':
        return status.turn === 'w' ? 'Хід белих'.replace('бел', 'біл') : 'Хід чорних';
    }
  }

  if (locale === 'tok') {
    switch (status.status) {
      case 'checkmate':
        return `pini anpa! ${winnerWord} li wawa`;
      case 'resigned':
        return `jan li weka — ${winnerWord} li wawa`;
      case 'timeout':
        return `tenpo li pini — ${winnerWord} li wawa`;
      case 'stalemate':
        return 'tawa li ken ala — jan ala li anpa';
      case 'draw_repetition':
        return 'jan ala li anpa (sama tenpo tu wan)';
      case 'draw_fifty':
        return 'jan ala li anpa (tawa 50)';
      case 'draw_insufficient':
        return 'jan ala li anpa (ijo lili taso)';
      case 'draw_other':
        return 'jan ala li anpa';
      case 'draw_agreed':
        return 'jan tu li toki e sama';
      case 'playing':
        return status.turn === 'w' ? 'walo li tawa' : 'pimeja li tawa';
    }
  }

  // en
  switch (status.status) {
    case 'checkmate':
      return `Checkmate! ${winnerWord} wins`;
    case 'resigned':
      return `Resignation — ${winnerWord} wins`;
    case 'timeout':
      return `Time out — ${winnerWord} wins`;
    case 'stalemate':
      return 'Stalemate — Draw';
    case 'draw_repetition':
      return 'Draw by repetition';
    case 'draw_fifty':
      return 'Draw (50-move rule)';
    case 'draw_insufficient':
      return 'Draw (insufficient material)';
    case 'draw_other':
      return 'Draw';
    case 'draw_agreed':
      return 'Draw by agreement';
    case 'playing':
      return status.turn === 'w' ? 'White to move' : 'Black to move';
  }
}

export function localizeEloLabel(elo: number, locale: Locale): string {
  const e = clampElo(elo);
  if (locale === 'uk') {
    if (e < 600) return 'Новачок';
    if (e < 1000) return 'Аматор';
    if (e < 1400) return 'Клубний гравець';
    if (e < 1800) return 'Розрядник';
    if (e < 2200) return 'Кандидат у майстри';
    if (e < 2600) return 'Майстер ФІДЕ';
    if (e < 2900) return 'Міжнародний майстер';
    return 'Гросмейстер';
  }
  if (locale === 'en') {
    if (e < 600) return 'Beginner';
    if (e < 1000) return 'Casual';
    if (e < 1400) return 'Club Player';
    if (e < 1800) return 'Intermediate';
    if (e < 2200) return 'Candidate Master';
    if (e < 2600) return 'FIDE Master';
    if (e < 2900) return 'International Master';
    return 'Grandmaster';
  }
  if (locale === 'tok') {
    if (e < 600) return 'jan sin';
    if (e < 1000) return 'jan musi';
    if (e < 1400) return 'kulupu musi';
    if (e < 1800) return 'jan sona';
    if (e < 2200) return 'jan wawa';
    if (e < 2600) return 'jan wawa suli';
    if (e < 2900) return 'jan sona suli';
    return 'jan wawa nanpa wan';
  }
  if (e < 600) return 'Новичок';
  if (e < 1000) return 'Любитель';
  if (e < 1400) return 'Клубный игрок';
  if (e < 1800) return 'Разрядник';
  if (e < 2200) return 'Кандидат в мастера';
  if (e < 2600) return 'Мастер ФИДЕ';
  if (e < 2900) return 'Международный мастер';
  return 'Гроссмейстер';
}

export function localizeEloDescription(elo: number, locale: Locale): string {
  const e = clampElo(elo);
  if (locale === 'uk') {
    if (e < 600) return 'Часто помиляється і зіває фігури';
    if (e < 1000) return 'Грає просто, інколи пропускає тактику';
    if (e < 1400) return 'Міцна аматорська та клубна гра';
    if (e < 1800) return 'Рахує тактику та карає за зевки';
    if (e < 2200) return 'Сильна позиційна й тактична гра';
    if (e < 2600) return 'Рівень майстра з глибоким розрахунком';
    if (e < 2900) return 'Гросмейстерська точність';
    return 'Максимальна сила Stockfish 19 Lite';
  }
  if (locale === 'en') {
    if (e < 600) return 'Makes frequent mistakes and hangs pieces';
    if (e < 1000) return 'Plays simply, occasionally misses tactics';
    if (e < 1400) return 'Solid casual and club-level chess';
    if (e < 1800) return 'Calculates tactics and punishes blunders';
    if (e < 2200) return 'Strong positional and tactical play';
    if (e < 2600) return 'Master-level play with deep calculation';
    if (e < 2900) return 'Grandmaster accuracy';
    return 'Maximum Stockfish 19 Lite strength';
  }
  if (locale === 'tok') {
    if (e < 600) return 'ona li pakala mute lon supa';
    if (e < 1000) return 'musi lili, taso ona li lukin ala e utala ale';
    if (e < 1400) return 'musi pona pi kulupu';
    if (e < 1800) return 'ona li lukin e utala li pona';
    if (e < 2200) return 'musi wawa mute lon ma ale';
    if (e < 2600) return 'wawa suli pi jan sona';
    if (e < 2900) return 'pona pi jan wawa nanpa wan';
    return 'wawa ale pi ilo Stockfish 19 Lite';
  }
  if (e < 600) return 'Часто ошибается и зевает фигуры';
  if (e < 1000) return 'Играет просто, иногда упускает тактику';
  if (e < 1400) return 'Крепкая любительская и клубная игра';
  if (e < 1800) return 'Считает тактику и наказывает за зевки';
  if (e < 2200) return 'Сильная позиционная и тактическая игра';
  if (e < 2600) return 'Уровень мастера с глубоким расчётом';
  if (e < 2900) return 'Гроссмейстерская точность';
  return 'Максимальная сила Stockfish 19 Lite';
}

const CLASSIFICATION_LABELS: Record<Locale, Record<MoveClassification, string>> = {
  ru: {
    great: 'Отличный',
    best: 'Лучший',
    excellent: 'Сильный',
    good: 'Хороший',
    inaccuracy: 'Неточность',
    mistake: 'Ошибка',
    blunder: 'Зевок',
  },
  uk: {
    great: 'Чудовий',
    best: 'Найкращий',
    excellent: 'Сильний',
    good: 'Добрий',
    inaccuracy: 'Неточність',
    mistake: 'Помилка',
    blunder: 'Зевок',
  },
  en: {
    great: 'Great',
    best: 'Best',
    excellent: 'Excellent',
    good: 'Good',
    inaccuracy: 'Inaccuracy',
    mistake: 'Mistake',
    blunder: 'Blunder',
  },
  tok: {
    great: 'wawa',
    best: 'nanpa wan',
    excellent: 'pona suli',
    good: 'pona',
    inaccuracy: 'ike lili',
    mistake: 'pakala',
    blunder: 'pakala suli',
  },
};

export function localizeClassification(
  c: MoveClassification,
  locale: Locale
): string {
  return CLASSIFICATION_LABELS[locale][c];
}

const PUZZLE_TRANSLATIONS: Record<
  Exclude<Locale, 'ru'>,
  Record<string, { title: string; description: string }>
> = {
  uk: {
    'back-rank-1': {
      title: 'Мат на останній лінії',
      description: 'Білі ставлять мат в 1 хід, використовуючи слабкість 8-ї лінії.',
    },
    'scholars-mate': {
      title: 'Дитячий мат',
      description: 'Знайдіть вирішальний удар по полю f7 в один хід.',
    },
    'arabian-mate': {
      title: 'Арабський мат',
      description: 'Класична взаємодія тури й коня на краю дошки.',
    },
    'smothered-1': {
      title: 'Спертий мат конем',
      description: 'Чорний король заблокований власними фігурами.',
    },
    'rook-roller-2': {
      title: 'Жертва тури на b8',
      description: 'Відволікання та мат по 8-й горизонталі у 2 ходи.',
    },
    'double-rook-e8': {
      title: 'Прорив по лінії e',
      description: 'Розмін із перевантаженим захистом і матом наприкінці.',
    },
    'royal-fork': {
      title: 'Королівська виделка',
      description: 'Подвійний удар конем на короля та ферзя.',
    },
    'philidor-legacy': {
      title: 'Спадщина Філідора',
      description: 'Жертва ферзя заради ефектного спертого мату.',
    },
  },
  en: {
    'back-rank-1': {
      title: 'Back-Rank Mate',
      description: 'White delivers checkmate in 1 by exploiting the weak 8th rank.',
    },
    'scholars-mate': {
      title: "Scholar's Mate",
      description: 'Find the decisive strike on f7 in one move.',
    },
    'arabian-mate': {
      title: 'Arabian Mate',
      description: 'Classic rook and knight coordination at the edge of the board.',
    },
    'smothered-1': {
      title: 'Smothered Knight Mate',
      description: "Black's king is trapped behind its own pieces.",
    },
    'rook-roller-2': {
      title: 'Rook Sacrifice on b8',
      description: 'Deflect the defender and mate on the back rank in 2 moves.',
    },
    'double-rook-e8': {
      title: 'Breakthrough on the e-file',
      description: 'Overload the defender and finish with checkmate.',
    },
    'royal-fork': {
      title: 'Royal Fork',
      description: 'Double knight attack hitting both king and queen.',
    },
    'philidor-legacy': {
      title: "Philidor's Legacy",
      description: 'Sacrifice the queen to set up a classic smothered mate.',
    },
  },
  tok: {
    'back-rank-1': {
      title: 'pini anpa lon linja pini',
      description: 'walo li pini anpa lon tawa wan kepeken linja pini.',
    },
    'scholars-mate': {
      title: 'pini anpa pi jan lili',
      description: 'o alasa e utala wawa lon ma f7 kepeken tawa wan.',
    },
    'arabian-mate': {
      title: 'pini anpa Alapi',
      description: 'tomo awen en soweli tawa li pali lon poka supa.',
    },
    'smothered-1': {
      title: 'pini anpa pi soweli tawa',
      description: 'ijo ona sama li poki e jan lawa pimeja.',
    },
    'rook-roller-2': {
      title: 'pana e tomo awen lon b8',
      description: 'o weka e jan awen li pini anpa lon tawa tu.',
    },
    'double-rook-e8': {
      title: 'pakala lon linja e',
      description: 'o weka e awen li pini anpa.',
    },
    'royal-fork': {
      title: 'utala tu pi jan lawa',
      description: 'soweli li utala e jan lawa e jan lawa meli lon tenpo wan.',
    },
    'philidor-legacy': {
      title: 'nasin majuna Pilito',
      description: 'o pana e jan lawa meli tawa pini anpa pona.',
    },
  },
};

export function localizePuzzle(
  puzzle: ChessPuzzle,
  locale: Locale
): { title: string; description: string } {
  if (locale === 'ru') {
    return { title: puzzle.title, description: puzzle.description };
  }
  return (
    PUZZLE_TRANSLATIONS[locale][puzzle.id] ?? {
      title: puzzle.title,
      description: puzzle.description,
    }
  );
}
