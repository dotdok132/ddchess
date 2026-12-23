import { useEffect, useRef } from 'react';
import type { MoveRecord } from '../game/types';
import { useI18n } from '../i18n/I18nContext';

interface HorizontalMoveTickerProps {
  moves: MoveRecord[];
  viewIndex: number;
  moveBadges?: Map<number, { symbol: string; color: string }>;
  onSelectPly: (ply: number) => void;
}

export function HorizontalMoveTicker({
  moves,
  viewIndex,
  moveBadges,
  onSelectPly,
}: HorizontalMoveTickerProps) {
  const { t } = useI18n();
  const tickerRef = useRef<HTMLDivElement | null>(null);
  const activeChipRef = useRef<HTMLButtonElement | null>(null);

  // Scroll ONLY horizontally inside the isolated ticker container — never scroll the page
  useEffect(() => {
    const container = tickerRef.current;
    const el = activeChipRef.current;
    if (!container || !el) return;

    const targetLeft =
      el.offsetLeft - container.clientWidth / 2 + el.offsetWidth / 2;
    container.scrollLeft = Math.max(0, targetLeft);
  }, [viewIndex]);

  return (
    <div className="move-ticker-shell">
      <div
        ref={tickerRef}
        className="move-ticker"
        role="navigation"
        aria-label={t('history.tickerAria')}
      >
        {moves.length === 0 ? (
          <span className="move-ticker-empty">1. …</span>
        ) : (
          moves.map((move) => {
            const isWhite = move.color === 'w';
            const moveNumber = Math.ceil(move.ply / 2);
            const isActive = viewIndex === move.ply;
            const badge = moveBadges?.get(move.ply);

            return (
              <button
                key={move.ply}
                ref={isActive ? activeChipRef : undefined}
                type="button"
                className={`ticker-move-btn ${isActive ? 'is-active' : ''}`}
                onClick={() => onSelectPly(move.ply)}
              >
                {isWhite && (
                  <span className="ticker-move-num">{moveNumber}.</span>
                )}
                <span>{move.san}</span>
                {badge && (
                  <span
                    className="ticker-move-badge"
                    style={{ color: badge.color }}
                  >
                    {badge.symbol}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
