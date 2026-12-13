import type { MouseEvent } from 'react';
import {
  CLASSIFICATION_META,
  type EvalPoint,
} from '../review/reviewClassifier';

interface EvalGraphProps {
  points: EvalPoint[];
  viewIndex: number;
  onSelectPly: (ply: number) => void;
}

const WIDTH = 320;
const HEIGHT = 92;

export function EvalGraph({ points, viewIndex, onSelectPly }: EvalGraphProps) {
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

  const linePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPoints = `0,${HEIGHT} ${linePoints} ${WIDTH},${HEIGHT}`;
  const cursorX = toX(Math.min(maxPly, Math.max(0, viewIndex)));

  const handleClick = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left) / rect.width)
    );
    const targetPly = Math.round(ratio * maxPly);
    onSelectPly(targetPly);
  };

  return (
    <div className="eval-graph-wrap">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="eval-graph-svg"
        role="img"
        aria-label="График оценки партии по ходам"
        onClick={handleClick}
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
            point.classification !== 'blunder' &&
            point.classification !== 'mistake'
          ) {
            return null;
          }
          const color = CLASSIFICATION_META[point.classification].color;
          return (
            <circle
              key={point.ply}
              cx={x}
              cy={y}
              r="3.2"
              fill={color}
              stroke="#161412"
              strokeWidth="1"
            />
          );
        })}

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
