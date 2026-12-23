import { useState, type PointerEvent } from 'react';
import { formatEvalText } from '../game/chessHelpers';
import { useI18n } from '../i18n/I18nContext';
import {
  CLASSIFICATION_META,
  type EvalPoint,
} from '../review/reviewClassifier';

interface EvalGraphMoveMeta {
  ply: number;
  san: string;
  color: 'w' | 'b';
}

interface EvalGraphProps {
  points: EvalPoint[];
  viewIndex: number;
  moves?: EvalGraphMoveMeta[];
  onSelectPly: (ply: number) => void;
}

const WIDTH = 320;
const HEIGHT = 92;

export function EvalGraph({
  points,
  viewIndex,
  moves,
  onSelectPly,
}: EvalGraphProps) {
  const { t } = useI18n();
  const [hoverPly, setHoverPly] = useState<number | null>(null);
  const [scrubbing, setScrubbing] = useState(false);

  if (points.length === 0) return null;

  const maxPly = Math.max(1, points.length - 1);
  const toX = (ply: number) => (ply / maxPly) * WIDTH;
  const toY = (whitePercent: number) =>
    HEIGHT - (Math.max(2, Math.min(98, whitePercent)) / 100) * HEIGHT;

  const coords = points.map((p) => ({
    x: toX(p.ply),
    y: toY(p.whitePercent),
    point: p,
  }));

  const linePoints = coords
    .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(' ');
  const areaPoints = `0,${HEIGHT} ${linePoints} ${WIDTH},${HEIGHT}`;
  const cursorX = toX(Math.min(maxPly, Math.max(0, viewIndex)));

  const computePlyFromEvent = (e: PointerEvent<SVGSVGElement>): number => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const ratio = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left) / rect.width)
    );
    return Math.round(ratio * maxPly);
  };

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }
    setScrubbing(true);
    const ply = computePlyFromEvent(e);
    setHoverPly(ply);
    onSelectPly(ply);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const ply = computePlyFromEvent(e);
    setHoverPly(ply);
    if (scrubbing) {
      onSelectPly(ply);
    }
  };

  const handlePointerUp = (e: PointerEvent<SVGSVGElement>) => {
    if (scrubbing) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      setScrubbing(false);
    }
  };

  const activeTooltipPly = hoverPly;
  const tooltipPoint =
    activeTooltipPly !== null ? points[activeTooltipPly] ?? null : null;
  const tooltipMove =
    activeTooltipPly !== null && activeTooltipPly > 0 && moves
      ? moves[activeTooltipPly - 1] ?? null
      : null;
  const tooltipXPercent =
    activeTooltipPly !== null ? (activeTooltipPly / maxPly) * 100 : 0;

  return (
    <div className="eval-graph-wrap">
      {tooltipPoint && (
        <div
          className="eval-graph-tooltip"
          style={{
            insetInlineStart: `${Math.max(12, Math.min(88, tooltipXPercent))}%`,
          }}
        >
          {tooltipMove
            ? `${Math.ceil(tooltipMove.ply / 2)}${
                tooltipMove.color === 'w' ? '. ' : '… '
              }${tooltipMove.san}`
            : 'Start'}{' '}
          · <strong>{formatEvalText(tooltipPoint.score)}</strong>
        </div>
      )}

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className={`eval-graph-svg ${scrubbing ? 'is-scrubbing' : ''}`}
        role="img"
        aria-label={t('review.evalGraphAria')}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          if (!scrubbing) setHoverPly(null);
        }}
      >
        <rect x="0" y="0" width={WIDTH} height={HEIGHT} fill="#26211d" />
        <polygon points={areaPoints} fill="#ede6d6" fillOpacity="0.88" />
        <line
          x1="0"
          y1={HEIGHT / 2}
          x2={WIDTH}
          y2={HEIGHT / 2}
          stroke="#70685c"
          strokeWidth="0.8"
          strokeDasharray="3 3"
        />
        <polyline
          points={linePoints}
          fill="none"
          stroke="#c88d3d"
          strokeWidth="1.6"
        />

        {coords.map(({ x, y, point }) => {
          if (
            point.classification !== 'brilliant' &&
            point.classification !== 'great' &&
            point.classification !== 'blunder' &&
            point.classification !== 'mistake'
          ) {
            return null;
          }
          const color = CLASSIFICATION_META[point.classification].color;
          const r =
            point.classification === 'brilliant' ||
            point.classification === 'blunder'
              ? 3.8
              : 3.1;
          return (
            <circle
              key={point.ply}
              cx={x}
              cy={y}
              r={r}
              fill={color}
              stroke="#161412"
              strokeWidth="1"
            />
          );
        })}

        {hoverPly !== null && hoverPly !== viewIndex && (
          <line
            x1={toX(hoverPly)}
            y1="0"
            x2={toX(hoverPly)}
            y2={HEIGHT}
            stroke="#ede6d6"
            strokeOpacity="0.45"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
        )}

        <line
          x1={cursorX}
          y1="0"
          x2={cursorX}
          y2={HEIGHT}
          stroke="#c88d3d"
          strokeWidth="1.8"
        />
      </svg>
    </div>
  );
}
