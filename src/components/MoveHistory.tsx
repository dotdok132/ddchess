import { useEffect, useMemo, useRef, useState } from 'react';
import type { MoveRecord } from '../game/types';
import { useI18n } from '../i18n/I18nContext';

interface MoveHistoryProps {
  moves: MoveRecord[];
  viewIndex: number;
  pgn: string;
  hidePlaybackBar?: boolean;
  moveBadges?: Map<number, { symbol: string; color: string }>;
  openingLabel?: string | null;
  onSelectPly: (index: number) => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onGoToStart: () => void;
  onGoToEnd: () => void;
}

interface MovePair {
  moveNumber: number;
  white?: MoveRecord;
  black?: MoveRecord;
}

export function MoveHistory({
  moves,
  viewIndex,
  pgn,
  hidePlaybackBar = false,
  moveBadges,
  openingLabel = null,
  onSelectPly,
  onStepBack,
  onStepForward,
  onGoToStart,
  onGoToEnd,
}: MoveHistoryProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const activePlyRef = useRef<HTMLButtonElement | null>(null);

  const pairs = useMemo<MovePair[]>(() => {
    const result: MovePair[] = [];
    for (let i = 0; i < moves.length; i += 2) {
      result.push({
        moveNumber: Math.floor(i / 2) + 1,
        white: moves[i],
        black: moves[i + 1],
      });
    }
    return result;
  }, [moves]);

  // Keep currently viewed ply visible inside the list container WITHOUT scrolling the page
  useEffect(() => {
    const container = scrollContainerRef.current;
    const el = activePlyRef.current;
    if (!container || !el) return;

    const elTop = el.offsetTop;
    const elBottom = elTop + el.offsetHeight;
    if (elTop < container.scrollTop) {
      container.scrollTop = Math.max(0, elTop - 4);
    } else if (elBottom > container.scrollTop + container.clientHeight) {
      container.scrollTop = elBottom - container.clientHeight + 4;
    }
  }, [viewIndex]);

  // Keyboard navigation (skip if focus is inside form controls or dialog)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onStepBack();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onStepForward();
      } else if (e.key === 'Home') {
        e.preventDefault();
        onGoToStart();
      } else if (e.key === 'End') {
        e.preventDefault();
        onGoToEnd();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStepBack, onStepForward, onGoToStart, onGoToEnd]);

  const handleCopyPgn = async () => {
    try {
      await navigator.clipboard.writeText(pgn);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  };

  return (
    <section className="panel history-panel" aria-label={t('history.aria')}>
      <header className="panel-header">
        <h2 className="panel-title">{t('history.title')}</h2>
        <button
          type="button"
          className="btn btn-secondary btn-xs"
          onClick={handleCopyPgn}
          disabled={moves.length === 0}
        >
          {copied ? t('history.copied') : 'PGN'}
        </button>
      </header>

      {openingLabel && (
        <div className="opening-bar" title={openingLabel}>
          <span className="opening-bar-label">{t('history.openingLabel')}:</span>{' '}
          <span className="opening-bar-name">{openingLabel}</span>
        </div>
      )}

      {!hidePlaybackBar && (
        <div className="playback-bar" role="toolbar" aria-label={t('history.navAria')}>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onGoToStart}
            disabled={viewIndex === 0}
            aria-label={t('history.goStart')}
            title={t('history.goStartHint')}
          >
            |&lt;
          </button>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onStepBack}
            disabled={viewIndex === 0}
            aria-label={t('history.stepBack')}
            title={t('history.stepBackHint')}
          >
            &lt;
          </button>
          <span className="ply-counter">
            {viewIndex} / {moves.length}
          </span>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onStepForward}
            disabled={viewIndex === moves.length}
            aria-label={t('history.stepForward')}
            title={t('history.stepForwardHint')}
          >
            &gt;
          </button>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onGoToEnd}
            disabled={viewIndex === moves.length}
            aria-label={t('history.goEnd')}
            title={t('history.goEndHint')}
          >
            &gt;|
          </button>
        </div>
      )}

      <div ref={scrollContainerRef} className="moves-scroll">
        {pairs.length === 0 ? (
          <p className="moves-empty">1. …</p>
        ) : (
          <div className="moves-table">
            {pairs.map((pair) => (
              <div key={pair.moveNumber} className="move-row">
                <span className="move-number">{pair.moveNumber}.</span>
                {pair.white && (() => {
                  const badge = moveBadges?.get(pair.white.ply);
                  return (
                    <button
                      ref={viewIndex === pair.white.ply ? activePlyRef : undefined}
                      type="button"
                      className={`move-cell ${
                        viewIndex === pair.white.ply ? 'is-active' : ''
                      }`}
                      onClick={() => onSelectPly(pair.white!.ply)}
                    >
                      <span>{pair.white.san}</span>
                      {badge && (
                        <span
                          className="move-cell-badge"
                          style={{ color: badge.color }}
                        >
                          {badge.symbol}
                        </span>
                      )}
                    </button>
                  );
                })()}
                {pair.black ? (() => {
                  const badge = moveBadges?.get(pair.black.ply);
                  return (
                    <button
                      ref={viewIndex === pair.black.ply ? activePlyRef : undefined}
                      type="button"
                      className={`move-cell ${
                        viewIndex === pair.black.ply ? 'is-active' : ''
                      }`}
                      onClick={() => onSelectPly(pair.black!.ply)}
                    >
                      <span>{pair.black.san}</span>
                      {badge && (
                        <span
                          className="move-cell-badge"
                          style={{ color: badge.color }}
                        >
                          {badge.symbol}
                        </span>
                      )}
                    </button>
                  );
                })() : (
                  <span className="move-cell-placeholder" />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
