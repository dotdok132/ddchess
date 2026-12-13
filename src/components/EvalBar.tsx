import { evalToWhitePercent, formatEvalText } from '../game/chessHelpers';
import type { EvalScore, PlayerColor } from '../game/types';

interface EvalBarProps {
  evalScore: EvalScore;
  orientation: PlayerColor;
}

export function EvalBar({ evalScore, orientation }: EvalBarProps) {
  const whitePercent = evalToWhitePercent(evalScore);
  const label = formatEvalText(evalScore);

  const isWhiteWinning =
    evalScore.type === 'mate'
      ? evalScore.value > 0
      : evalScore.value >= 0;

  // When White is at the bottom (orientation === 'w'), White fills from bottom up.
  // When Black is at the bottom (orientation === 'b'), White fills from top down.
  const whiteAtBottom = orientation === 'w';
  const showLabelOnBottom = whiteAtBottom ? isWhiteWinning : !isWhiteWinning;

  return (
    <aside
      className="eval-bar"
      aria-label={`Оценка позиции: ${label}`}
      title={
        evalScore.depth
          ? `Оценка Stockfish: ${label} (глубина ${evalScore.depth})`
          : `Оценка позиции: ${label}`
      }
    >
      <div
        className={`eval-bar-track ${
          whiteAtBottom ? 'white-bottom' : 'white-top'
        }`}
      >
        <div
          className="eval-bar-white"
          style={{ blockSize: `${whitePercent}%` }}
        />
        <span
          className={`eval-bar-label ${
            showLabelOnBottom ? 'at-bottom' : 'at-top'
          } ${isWhiteWinning ? 'on-white' : 'on-black'}`}
        >
          {label}
        </span>
      </div>
    </aside>
  );
}
