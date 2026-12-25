import { expect, test } from 'vitest';
import type { Tool } from '../types';
import { createClay, heightOf } from './clay';
import { createThrowing, type Finger } from './throwing';

const FRAME = 1 / 60;
const start = (size: 'small' | 'medium' = 'medium') => createThrowing(createClay(size), () => 0.5);
type Wheel = ReturnType<typeof start>;

function drag(wheel: Wheel, from: Finger, to: Finger, tool: Tool = 'shape', seconds = 1) {
  let folded = false;
  for (let t = 0; t <= seconds + 0.3; t += FRAME) {
    const share = Math.min(t / seconds, 1);
    const finger = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
    folded = wheel.step(FRAME, finger, tool) || folded;
  }
  wheel.step(FRAME, null, tool);
  return folded;
}
const pull = (wheel: Wheel) => drag(wheel, { x: 6, y: 0 }, { x: 6, y: heightOf(wheel.state.clay) + 1 });

test('dragging up pulls the pot higher', () => {
  const wheel = start();
  const before = heightOf(wheel.state.clay);
  pull(wheel);
  expect(heightOf(wheel.state.clay)).toBeGreaterThan(before + 0.5);
});

test('dragging away from the middle widens the pot, from either side', () => {
  for (const side of [1, -1]) {
    const wheel = start();
    const before = wheel.state.clay.radius[40]!;
    const y = heightOf(wheel.state.clay) * 0.7;
    drag(wheel, { x: 6 * side, y }, { x: 8 * side, y });
    expect(wheel.state.clay.radius[40]).toBeGreaterThan(before + 1);
    drag(wheel, { x: 8 * side, y }, { x: 6 * side, y });
    expect(wheel.state.clay.radius[40]).toBeCloseTo(before, 0);
  }
});

test('touching the air above the pot does nothing', () => {
  const wheel = start();
  const before = structuredClone(wheel.state.clay);
  drag(wheel, { x: 0, y: 15 }, { x: 5, y: 25 });
  expect(wheel.state.clay).toEqual(before);
});

test('pulling too far folds the pot once, after a warning', () => {
  const wheel = start('small');
  let warned = 0;
  let folds = 0;
  for (let i = 0; i < 40 && folds === 0; i++) {
    if (wheel.state.strain.amount > 0.5) warned++;
    if (pull(wheel)) folds++;
  }
  expect(folds).toBe(1);
  expect(warned).toBeGreaterThan(0);
  expect(wheel.state.collapse?.cause).toBe('thin');
  const standing = heightOf(wheel.state.clay);
  for (let i = 0; i < 90; i++) expect(wheel.step(FRAME, { x: 5, y: 2 }, 'shape')).toBe(false);
  expect(wheel.state.collapse?.progress).toBe(1);
  expect(heightOf(wheel.state.clay)).toBeLessThanOrEqual(standing);
});
