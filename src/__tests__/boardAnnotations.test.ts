import { describe, expect, it } from 'vitest';
import {
  computeArrowGeometry,
  pickAnnotationColor,
  togglePlanArrow,
  togglePlanHighlight,
  type PlanArrow,
  type PlanHighlight,
} from '../components/boardAnnotations';

describe('boardAnnotations', () => {
  it('picks annotation colors from modifier keys', () => {
    expect(pickAnnotationColor({})).toBe('orange');
    expect(pickAnnotationColor({ shiftKey: true })).toBe('green');
    expect(pickAnnotationColor({ altKey: true })).toBe('blue');
    expect(pickAnnotationColor({ ctrlKey: true })).toBe('red');
    expect(pickAnnotationColor({ metaKey: true })).toBe('red');
  });

  it('toggles, recolors, and ignores zero-length arrows', () => {
    let arrows: PlanArrow[] = [];

    arrows = togglePlanArrow(arrows, { from: 'e2', to: 'e2', color: 'orange' });
    expect(arrows).toEqual([]);

    arrows = togglePlanArrow(arrows, { from: 'e2', to: 'e4', color: 'orange' });
    expect(arrows).toEqual([{ from: 'e2', to: 'e4', color: 'orange' }]);

    arrows = togglePlanArrow(arrows, { from: 'e2', to: 'e4', color: 'green' });
    expect(arrows).toEqual([{ from: 'e2', to: 'e4', color: 'green' }]);

    arrows = togglePlanArrow(arrows, { from: 'e2', to: 'e4', color: 'green' });
    expect(arrows).toEqual([]);
  });

  it('toggles and recolors square highlights', () => {
    let highlights: PlanHighlight[] = [];

    highlights = togglePlanHighlight(highlights, {
      square: 'd4',
      color: 'orange',
    });
    expect(highlights).toEqual([{ square: 'd4', color: 'orange' }]);

    highlights = togglePlanHighlight(highlights, {
      square: 'd4',
      color: 'blue',
    });
    expect(highlights).toEqual([{ square: 'd4', color: 'blue' }]);

    highlights = togglePlanHighlight(highlights, {
      square: 'd4',
      color: 'blue',
    });
    expect(highlights).toEqual([]);
  });

  it('computes straight/diagonal arrows and L-shaped knight arrows for both orientations', () => {
    expect(computeArrowGeometry('e4', 'e4', 'w')).toBeNull();

    const straightWhite = computeArrowGeometry('e2', 'e4', 'w');
    expect(straightWhite?.isKnight).toBe(false);
    expect(straightWhite?.startX).toBe(450);
    expect(straightWhite?.startY).toBeLessThan(650);

    const straightBlack = computeArrowGeometry('e2', 'e4', 'b');
    expect(straightBlack?.isKnight).toBe(false);
    expect(straightBlack?.startX).toBe(350);
    expect(straightBlack?.startY).toBeGreaterThan(150);

    const knightVertical = computeArrowGeometry('g1', 'f3', 'w');
    expect(knightVertical?.isKnight).toBe(true);
    expect(knightVertical?.shaftPath).toContain('L 650 550 L');

    const knightHorizontal = computeArrowGeometry('e4', 'g5', 'w');
    expect(knightHorizontal?.isKnight).toBe(true);
    expect(knightHorizontal?.shaftPath).toContain('L 650 450 L');
  });
});
