import type { Square } from 'chess.js';
import type { PlayerColor } from '../game/types';
import { squareToGridPos } from './boardAnimation';

export type AnnotationColor = 'orange' | 'green' | 'blue' | 'red';

export interface PlanArrow {
  from: Square;
  to: Square;
  color: AnnotationColor;
}

export interface PlanHighlight {
  square: Square;
  color: AnnotationColor;
}

export const ANNOTATION_COLORS: Record<AnnotationColor, string> = {
  orange: '#f5a623',
  green: '#5bc25b',
  blue: '#3b9eff',
  red: '#eb4d4b',
};

export function pickAnnotationColor(mods: {
  shiftKey?: boolean;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}): AnnotationColor {
  if (mods.ctrlKey || mods.metaKey) return 'red';
  if (mods.altKey) return 'blue';
  if (mods.shiftKey) return 'green';
  return 'orange';
}

export function togglePlanArrow(
  arrows: readonly PlanArrow[],
  next: PlanArrow
): PlanArrow[] {
  if (next.from === next.to) return [...arrows];
  const idx = arrows.findIndex(
    (a) => a.from === next.from && a.to === next.to
  );
  if (idx === -1) return [...arrows, next];
  if (arrows[idx].color === next.color) {
    return [...arrows.slice(0, idx), ...arrows.slice(idx + 1)];
  }
  return arrows.map((a, i) => (i === idx ? next : a));
}

export function togglePlanHighlight(
  highlights: readonly PlanHighlight[],
  next: PlanHighlight
): PlanHighlight[] {
  const idx = highlights.findIndex((h) => h.square === next.square);
  if (idx === -1) return [...highlights, next];
  if (highlights[idx].color === next.color) {
    return [...highlights.slice(0, idx), ...highlights.slice(idx + 1)];
  }
  return highlights.map((h, i) => (i === idx ? next : h));
}

export interface ArrowGeometry {
  isKnight: boolean;
  startX: number;
  startY: number;
  shaftPath: string;
  headPoints: string;
}

const START_INSET = 16;
const TIP_INSET = 6;
const HEAD_LENGTH = 36;
const HEAD_HALF_WIDTH = 24;

export function computeArrowGeometry(
  from: Square,
  to: Square,
  orientation: PlayerColor
): ArrowGeometry | null {
  if (from === to) return null;

  const fromPos = squareToGridPos(from, orientation);
  const toPos = squareToGridPos(to, orientation);

  const dCol = toPos.col - fromPos.col;
  const dRow = toPos.row - fromPos.row;

  const x1 = (fromPos.col + 0.5) * 100;
  const y1 = (fromPos.row + 0.5) * 100;
  const x2 = (toPos.col + 0.5) * 100;
  const y2 = (toPos.row + 0.5) * 100;

  const isKnight =
    (Math.abs(dCol) === 2 && Math.abs(dRow) === 1) ||
    (Math.abs(dCol) === 1 && Math.abs(dRow) === 2);

  if (isKnight) {
    const elbowX = Math.abs(dCol) === 2 ? x2 : x1;
    const elbowY = Math.abs(dCol) === 2 ? y1 : y2;

    const dx1 = elbowX - x1;
    const dy1 = elbowY - y1;
    const len1 = Math.hypot(dx1, dy1) || 1;
    const startX = x1 + (dx1 / len1) * START_INSET;
    const startY = y1 + (dy1 / len1) * START_INSET;

    const dx2 = x2 - elbowX;
    const dy2 = y2 - elbowY;
    const len2 = Math.hypot(dx2, dy2) || 1;
    const u2x = dx2 / len2;
    const u2y = dy2 / len2;
    const px = -u2y;
    const py = u2x;

    const tipX = x2 - u2x * TIP_INSET;
    const tipY = y2 - u2y * TIP_INSET;
    const baseX = x2 - u2x * (TIP_INSET + HEAD_LENGTH);
    const baseY = y2 - u2y * (TIP_INSET + HEAD_LENGTH);

    return {
      isKnight: true,
      startX,
      startY,
      shaftPath: `M ${startX} ${startY} L ${elbowX} ${elbowY} L ${baseX} ${baseY}`,
      headPoints: `${tipX},${tipY} ${baseX + px * HEAD_HALF_WIDTH},${baseY + py * HEAD_HALF_WIDTH} ${baseX - px * HEAD_HALF_WIDTH},${baseY - py * HEAD_HALF_WIDTH}`,
    };
  }

  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;

  const startX = x1 + ux * START_INSET;
  const startY = y1 + uy * START_INSET;
  const tipX = x2 - ux * TIP_INSET;
  const tipY = y2 - uy * TIP_INSET;
  const baseX = x2 - ux * (TIP_INSET + HEAD_LENGTH);
  const baseY = y2 - uy * (TIP_INSET + HEAD_LENGTH);

  return {
    isKnight: false,
    startX,
    startY,
    shaftPath: `M ${startX} ${startY} L ${baseX} ${baseY}`,
    headPoints: `${tipX},${tipY} ${baseX + px * HEAD_HALF_WIDTH},${baseY + py * HEAD_HALF_WIDTH} ${baseX - px * HEAD_HALF_WIDTH},${baseY - py * HEAD_HALF_WIDTH}`,
  };
}
