import { formatEvalText } from '../game/chessHelpers';
import { useI18n } from '../i18n/I18nContext';
import {
  localizeClassification,
  type TranslationKey,
} from '../i18n/translations';
import type { ReviewDepthMode } from '../review/gameReviewRunner';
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
  whiteLabel?: string;
  blackLabel?: string;
  openingLabel?: string | null;
  sourceUrl?: string | null;
  depthMode?: ReviewDepthMode;
  onChangeDepthMode?: (mode: ReviewDepthMode) => void;
  autoPlaying?: boolean;
  onToggleAutoPlay?: () => void;
  onPracticePosition?: (fenBefore: string) => void;
  onStartReview: () => void;
  onCancelReview: () => void;
  onSelectPly: (ply: number) => void;
}

const SUMMARY_ROWS: Array<{
  labelKey: TranslationKey;
  keys: MoveClassification[];
  color: string;
  hideIfZero?: boolean;
}> = [
  {
    labelKey: 'review.sumBrilliant',
    keys: ['brilliant'],
    color: CLASSIFICATION_META.brilliant.color,
    hideIfZero: true,
  },
  {
    labelKey: 'review.sumGreatBest',
    keys: ['great', 'best'],
    color: CLASSIFICATION_META.best.color,
  },
  {
    labelKey: 'review.sumStrongGood',
    keys: ['excellent', 'good'],
    color: CLASSIFICATION_META.excellent.color,
  },
  {
    labelKey: 'review.sumInaccuracy',
    keys: ['inaccuracy'],
    color: CLASSIFICATION_META.inaccuracy.color,
  },
  {
    labelKey: 'review.sumMistake',
    keys: ['mistake'],
    color: CLASSIFICATION_META.mistake.color,
  },
  {
    labelKey: 'review.sumBlunder',
    keys: ['blunder'],
    color: CLASSIFICATION_META.blunder.color,
  },
];

const DEPTH_OPTIONS: Array<{ mode: ReviewDepthMode; labelKey: TranslationKey }> = [
  { mode: 'fast', labelKey: 'review.depthFast' },
  { mode: 'balanced', labelKey: 'review.depthBalanced' },
  { mode: 'deep', labelKey: 'review.depthDeep' },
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
  whiteLabel,
  blackLabel,
  openingLabel = null,
  sourceUrl = null,
  depthMode = 'balanced',
  onChangeDepthMode,
  autoPlaying = false,
  onToggleAutoPlay,
  onPracticePosition,
  onStartReview,
  onCancelReview,
  onSelectPly,
}: GameReviewPanelProps) {
  const { locale, t } = useI18n();
  const currentMove =
    report && viewIndex > 0 ? report.moves[viewIndex - 1] ?? null : null;

  const keyMoments = report
    ? report.moves.filter((m) => m.isKeyMoment)
    : [];
  const currentKeyIdx = currentMove
    ? keyMoments.findIndex((m) => m.ply === currentMove.ply)
    : -1;

  const handleNextKeyMoment = () => {
    if (keyMoments.length === 0) return;
    const next = keyMoments.find((m) => m.ply > viewIndex) ?? keyMoments[0];
    onSelectPly(next.ply);
  };

  const handlePrevKeyMoment = () => {
    if (keyMoments.length === 0) return;
    let prev = keyMoments[keyMoments.length - 1];
    for (let i = keyMoments.length - 1; i >= 0; i--) {
      if (keyMoments[i].ply < viewIndex) {
        prev = keyMoments[i];
        break;
      }
    }
    onSelectPly(prev.ply);
  };

  const handleJumpByCategory = (keys: MoveClassification[]) => {
    if (!report) return;
    const keySet = new Set(keys);
    const matching = report.moves.filter((m) => keySet.has(m.classification));
    if (matching.length === 0) return;
    const next = matching.find((m) => m.ply > viewIndex) ?? matching[0];
    onSelectPly(next.ply);
  };

  const depthBar = onChangeDepthMode ? (
    <div
      className="review-depth-bar"
      role="group"
      aria-label={t('review.depthAria')}
    >
      {DEPTH_OPTIONS.map((opt) => (
        <button
          key={opt.mode}
          type="button"
          className={`review-depth-pill ${
            depthMode === opt.mode ? 'is-selected' : ''
          }`}
          onClick={() => onChangeDepthMode(opt.mode)}
        >
          {t(opt.labelKey)}
        </button>
      ))}
    </div>
  ) : null;

  const openingRow =
    openingLabel || sourceUrl ? (
      <div className="review-opening-row">
        {openingLabel && (
          <span className="review-opening-text" title={openingLabel}>
            {openingLabel}
          </span>
        )}
        {sourceUrl && (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="review-source-link"
          >
            {t('review.openOnChessCom')}
          </a>
        )}
      </div>
    ) : null;

  if (status === 'running') {
    const pct =
      progress.total > 0
        ? Math.round((progress.done / progress.total) * 100)
        : 0;

    return (
      <section className="panel review-panel" aria-label={t('review.title')}>
        <header className="panel-header">
          <h2 className="panel-title">{t('review.title')}</h2>
          <span className="ply-counter">
            {progress.done} / {progress.total}
          </span>
        </header>

        {openingRow}

        <div className="review-progress-track" aria-label={t('review.progressAria')}>
          <div
            className="review-progress-fill"
            style={{ inlineSize: `${pct}%` }}
          />
        </div>

        <p className="opponent-bio">{t('review.runningHint')}</p>

        <button
          type="button"
          className="btn btn-secondary btn-full"
          onClick={onCancelReview}
        >
          {t('common.cancel')}
        </button>
      </section>
    );
  }

  if (status === 'error') {
    return (
      <section className="panel review-panel" aria-label={t('review.title')}>
        <header className="panel-header">
          <h2 className="panel-title">{t('review.title')}</h2>
        </header>
        {openingRow}
        {depthBar}
        <p className="opponent-bio">{error ?? t('review.errorFallback')}</p>
        <button
          type="button"
          className="btn btn-primary btn-full"
          onClick={onStartReview}
          disabled={movesCount === 0}
        >
          {t('common.retry')}
        </button>
      </section>
    );
  }

  if (!report) {
    return (
      <section className="panel review-panel" aria-label={t('review.title')}>
        <header className="panel-header">
          <h2 className="panel-title">{t('review.title')}</h2>
        </header>
        {openingRow}
        {depthBar}
        <p className="opponent-bio">
          {bestLine.length > 0
            ? t('play.bestLinePrefix', { line: bestLine.slice(0, 5).join(' ') })
            : t('review.idleDesc')}
        </p>
        <button
          type="button"
          className="btn btn-primary btn-full"
          onClick={onStartReview}
          disabled={movesCount === 0}
        >
          {t('review.startBtn')}
        </button>
      </section>
    );
  }

  const moveMeta = currentMove
    ? CLASSIFICATION_META[currentMove.classification]
    : null;
  const moveNumber = currentMove ? Math.ceil(currentMove.ply / 2) : 0;
  const isMistakeLike =
    currentMove !== null &&
    (currentMove.classification === 'inaccuracy' ||
      currentMove.classification === 'mistake' ||
      currentMove.classification === 'blunder');

  return (
    <section className="panel review-panel" aria-label={t('review.title')}>
      <header className="panel-header">
        <h2 className="panel-title">{t('review.title')}</h2>
        <button
          type="button"
          className="btn btn-secondary btn-xs"
          onClick={onStartReview}
        >
          {t('review.recalcBtn')}
        </button>
      </header>

      {openingRow}
      {depthBar}

      <div className="accuracy-grid">
        <div className="accuracy-card is-white">
          <span className="accuracy-side">{whiteLabel ?? t('common.white')}</span>
          <span className="accuracy-value">
            {report.white.accuracy.toFixed(1)}%
          </span>
          <span className="review-est-elo">
            {t('review.estRating', { elo: report.white.estimatedElo })}
          </span>
        </div>
        <div className="accuracy-card is-black">
          <span className="accuracy-side">{blackLabel ?? t('common.black')}</span>
          <span className="accuracy-value">
            {report.black.accuracy.toFixed(1)}%
          </span>
          <span className="review-est-elo">
            {t('review.estRating', { elo: report.black.estimatedElo })}
          </span>
        </div>
      </div>

      <EvalGraph
        points={report.evalPoints}
        viewIndex={viewIndex}
        moves={report.moves}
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
              {currentMove.san} ·{' '}
              {localizeClassification(currentMove.classification, locale)}
            </span>
            <span className="verdict-eval">
              {formatEvalText(currentMove.evalBefore)} →{' '}
              {formatEvalText(currentMove.evalAfter)}
            </span>
          </div>

          <p className="verdict-explanation">{currentMove.explanation}</p>

          {isMistakeLike && (
            <div className="verdict-details">
              {currentMove.bestMoveSan && (
                <p className="verdict-best">
                  {t('review.bestMove')} <strong>{currentMove.bestMoveSan}</strong>
                </p>
              )}
              {currentMove.refutationSanLine.length > 0 && (
                <p className="verdict-refutation">
                  {t('review.refutation', {
                    line: currentMove.refutationSanLine.join(' '),
                  })}
                </p>
              )}
              {onPracticePosition && (
                <button
                  type="button"
                  className="btn btn-secondary btn-xs verdict-practice-btn"
                  onClick={() => onPracticePosition(currentMove.fenBefore)}
                >
                  {t('review.practiceFromHere')}
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <p className="verdict-placeholder">{t('review.placeholder')}</p>
      )}

      <div className="review-key-nav">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handlePrevKeyMoment}
          disabled={keyMoments.length === 0}
          aria-label={t('review.prevKeyMoment')}
          title={t('review.prevKeyMoment')}
        >
          ←
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm review-key-next-btn"
          onClick={handleNextKeyMoment}
          disabled={keyMoments.length === 0}
        >
          {keyMoments.length > 0
            ? currentKeyIdx >= 0
              ? `${t('review.nextKeyShort')} (${currentKeyIdx + 1}/${keyMoments.length})`
              : t('review.nextKeyMoment', { count: keyMoments.length })
            : t('review.noErrors')}
        </button>
        {onToggleAutoPlay && (
          <button
            type="button"
            className={`btn btn-secondary btn-sm ${
              autoPlaying ? 'is-toggled' : ''
            }`}
            onClick={onToggleAutoPlay}
            disabled={movesCount === 0}
            aria-label={autoPlaying ? t('review.autoPause') : t('review.autoPlay')}
            title={autoPlaying ? t('review.autoPause') : t('review.autoPlay')}
          >
            {autoPlaying ? '⏸' : '▶'}
          </button>
        )}
      </div>

      <div className="review-counts-table">
        {SUMMARY_ROWS.map((row) => {
          const wCount = sumCounts(report.white.counts, row.keys);
          const bCount = sumCounts(report.black.counts, row.keys);
          if (row.hideIfZero && wCount === 0 && bCount === 0) {
            return null;
          }
          const total = wCount + bCount;
          return (
            <button
              key={row.labelKey}
              type="button"
              className={`review-count-row ${total > 0 ? 'is-clickable' : ''}`}
              disabled={total === 0}
              onClick={() => handleJumpByCategory(row.keys)}
            >
              <span className="review-count-num">{wCount}</span>
              <span className="review-count-label">
                <span
                  className="review-count-dot"
                  style={{ backgroundColor: row.color }}
                />
                {t(row.labelKey)}
              </span>
              <span className="review-count-num">{bCount}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
