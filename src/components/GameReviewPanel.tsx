import { formatEvalText } from '../game/chessHelpers';
import {
  CLASSIFICATION_META,
  type GameReviewReport,
  type MoveClassification,
} from '../review/reviewClassifier';
import { EvalGraph } from './EvalGraph';

interface GameReviewPanelProps {
  status: 'idle' | 'running' | 'error';
  progress: { done: number; total: number };
  error: string | null;
  report: GameReviewReport | null;
  bestLine?: string[];
  movesCount: number;
  viewIndex: number;
  onStartReview: () => void;
  onCancelReview: () => void;
  onSelectPly: (ply: number) => void;
}

const SUMMARY_ROWS: Array<{
  label: string;
  keys: MoveClassification[];
  color: string;
}> = [
  {
    label: 'Отличные / Лучшие',
    keys: ['great', 'best'],
    color: CLASSIFICATION_META.best.color,
  },
  {
    label: 'Сильные / Хорошие',
    keys: ['excellent', 'good'],
    color: CLASSIFICATION_META.excellent.color,
  },
  {
    label: 'Неточности',
    keys: ['inaccuracy'],
    color: CLASSIFICATION_META.inaccuracy.color,
  },
  {
    label: 'Ошибки',
    keys: ['mistake'],
    color: CLASSIFICATION_META.mistake.color,
  },
  {
    label: 'Зевки',
    keys: ['blunder'],
    color: CLASSIFICATION_META.blunder.color,
  },
];

function sumCounts(
  counts: Record<MoveClassification, number>,
  keys: MoveClassification[]
): number {
  return keys.reduce((acc, k) => acc + counts[k], 0);
}

export function GameReviewPanel({
  status,
  progress,
  error,
  report,
  bestLine = [],
  movesCount,
  viewIndex,
  onStartReview,
  onCancelReview,
  onSelectPly,
}: GameReviewPanelProps) {
  const currentMove =
    report && viewIndex > 0 ? report.moves[viewIndex - 1] ?? null : null;

  const keyMoments = report
    ? report.moves.filter((m) => m.isKeyMoment)
    : [];

  const handleNextKeyMoment = () => {
    if (keyMoments.length === 0) return;
    const next = keyMoments.find((m) => m.ply > viewIndex) ?? keyMoments[0];
    onSelectPly(next.ply);
  };

  if (status === 'running') {
    const pct =
      progress.total > 0
        ? Math.round((progress.done / progress.total) * 100)
        : 0;

    return (
      <section className="panel review-panel" aria-label="Гейм Ревью">
        <header className="panel-header">
          <h2 className="panel-title">Гейм Ревью</h2>
          <span className="ply-counter">
            {progress.done} / {progress.total}
          </span>
        </header>

        <div className="review-progress-track" aria-label="Прогресс анализа">
          <div
            className="review-progress-fill"
            style={{ inlineSize: `${pct}%` }}
          />
        </div>

        <p className="opponent-bio">
          Stockfish 19 разбирает каждый ход локально…
        </p>

        <button
          type="button"
          className="btn btn-secondary btn-full"
          onClick={onCancelReview}
        >
          Отменить
        </button>
      </section>
    );
  }

  if (status === 'error') {
    return (
      <section className="panel review-panel" aria-label="Гейм Ревью">
        <header className="panel-header">
          <h2 className="panel-title">Гейм Ревью</h2>
        </header>
        <p className="opponent-bio">{error ?? 'Не удалось выполнить разбор.'}</p>
        <button
          type="button"
          className="btn btn-primary btn-full"
          onClick={onStartReview}
          disabled={movesCount === 0}
        >
          Повторить
        </button>
      </section>
    );
  }

  if (!report) {
    return (
      <section className="panel review-panel" aria-label="Гейм Ревью">
        <header className="panel-header">
          <h2 className="panel-title">Гейм Ревью</h2>
        </header>
        <p className="opponent-bio">
          {bestLine.length > 0
            ? `Лучшая линия: ${bestLine.slice(0, 5).join(' ')}`
            : 'Оценка точности белых и чёрных, график преимущества, поиск ошибок, зевков и пояснения тренера.'}
        </p>
        <button
          type="button"
          className="btn btn-primary btn-full"
          onClick={onStartReview}
          disabled={movesCount === 0}
        >
          Запустить Гейм Ревью
        </button>
      </section>
    );
  }

  const moveMeta = currentMove
    ? CLASSIFICATION_META[currentMove.classification]
    : null;
  const moveNumber = currentMove ? Math.ceil(currentMove.ply / 2) : 0;

  return (
    <section className="panel review-panel" aria-label="Гейм Ревью">
      <header className="panel-header">
        <h2 className="panel-title">Гейм Ревью</h2>
        <button
          type="button"
          className="btn btn-secondary btn-xs"
          onClick={onStartReview}
        >
          Пересчитать
        </button>
      </header>

      <div className="accuracy-grid">
        <div className="accuracy-card is-white">
          <span className="accuracy-side">Белые</span>
          <span className="accuracy-value">
            {report.white.accuracy.toFixed(1)}%
          </span>
        </div>
        <div className="accuracy-card is-black">
          <span className="accuracy-side">Чёрные</span>
          <span className="accuracy-value">
            {report.black.accuracy.toFixed(1)}%
          </span>
        </div>
      </div>

      <EvalGraph
        points={report.evalPoints}
        viewIndex={viewIndex}
        onSelectPly={onSelectPly}
      />

      {currentMove && moveMeta ? (
        <div className="verdict-card">
          <div className="verdict-top">
            <span
              className="verdict-badge"
              style={{ backgroundColor: moveMeta.color }}
            >
              {moveMeta.symbol}
            </span>
            <span className="verdict-title">
              {moveNumber}
              {currentMove.color === 'w' ? '. ' : '... '}
              {currentMove.san} · {moveMeta.label}
            </span>
            <span className="verdict-eval">
              {formatEvalText(currentMove.evalBefore)} →{' '}
              {formatEvalText(currentMove.evalAfter)}
            </span>
          </div>

          <p className="verdict-explanation">{currentMove.explanation}</p>

          {currentMove.isKeyMoment && (
            <div className="verdict-details">
              {currentMove.bestMoveSan && (
                <p className="verdict-best">
                  Лучший ход: <strong>{currentMove.bestMoveSan}</strong>
                </p>
              )}
              {currentMove.refutationSanLine.length > 0 && (
                <p className="verdict-refutation">
                  Ответ: {currentMove.refutationSanLine.join(' ')}
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <p className="verdict-placeholder">
          Выберите ход в бланке или на графике, чтобы увидеть разбор.
        </p>
      )}

      <button
        type="button"
        className="btn btn-secondary btn-full"
        onClick={handleNextKeyMoment}
        disabled={keyMoments.length === 0}
      >
        {keyMoments.length > 0
          ? `Ключевой момент (${keyMoments.length}) →`
          : 'Ошибок и зевков не найдено'}
      </button>

      <div className="review-counts-table">
        {SUMMARY_ROWS.map((row) => (
          <div key={row.label} className="review-count-row">
            <span className="review-count-num">
              {sumCounts(report.white.counts, row.keys)}
            </span>
            <span className="review-count-label">
              <span
                className="review-count-dot"
                style={{ backgroundColor: row.color }}
              />
              {row.label}
            </span>
            <span className="review-count-num">
              {sumCounts(report.black.counts, row.keys)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
