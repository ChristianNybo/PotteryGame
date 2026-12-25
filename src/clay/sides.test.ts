import { expect, test } from 'vitest';
import type { Tool } from '../types';
import { heightOf, MAX_RADIUS, volumeOf } from './clay';
import { measure } from './measure';
import { createPinching } from './pinching';
import { createHandClay, outerAt, wallsOf, widestOf, type Touch } from './sides';

const FRAME = 1 / 60;
type Pot = ReturnType<typeof createPinching>;
const start = () => createPinching(createHandClay('medium'), () => 0.5);
const hand = (pot: Pot) => pot.state.clay as Parameters<typeof wallsOf>[0];

/** Works on a pot for a while. Returns true if it folded. */
function work(pot: Pot, seconds: number, tool: Tool, touch: (time: number, share: number) => Touch) {
  for (let t = 0; t < seconds; t += FRAME) if (pot.step(FRAME, touch(t, t / seconds), tool)) return true;
  pot.step(FRAME, null, tool);
  return false;
}
const still = (angle: number, y: number) => () => ({ angle, y });

/** Clay in the walls as it is drawn, added up from all directions. */
function drawnVolume(pot: Pot) {
  const { outer, inner, columns } = wallsOf(hand(pot), 96);
  return outer.reduce((total, radius, i) => total + ((radius ** 2 - inner[i]! ** 2) * Math.PI * pot.state.clay.height[Math.floor(i / columns)]!) / columns, 0);
}

test('pinching one side makes only that side thinner, and the pot higher', () => {
  const pot = start();
  const wallTo = (column: number) => {
    const { outer, inner } = wallsOf(hand(pot));
    return outer[28 * 32 + column]! - inner[28 * 32 + column]!;
  };
  const [near, far, height] = [wallTo(0), wallTo(16), heightOf(pot.state.clay)];
  work(pot, 1, 'pinch', still(0, height / 2));
  expect(wallTo(0)).toBeLessThan(near * 0.75);
  expect(wallTo(16)).toBeCloseTo(far, 1);
  expect(heightOf(pot.state.clay)).toBeGreaterThan(height);
});

test('no tool adds or removes clay', () => {
  const pot = start();
  const before = volumeOf(pot.state.clay);
  const walls = drawnVolume(pot);
  for (const [tool, angle] of [['pinch', 1], ['out', 1.4], ['press', 4], ['smooth', 2], ['pinch', 5]] as const) {
    work(pot, 1, tool, (t) => ({ angle: angle + t, y: heightOf(pot.state.clay) * 0.6 }));
  }
  expect(volumeOf(pot.state.clay)).toBeCloseTo(before, 6);
  expect(Math.abs(drawnVolume(pot) / walls - 1)).toBeLessThan(0.02);
});

test('two sides can be pressed in to make an oval pot', () => {
  const pot = start();
  for (const angle of [0, Math.PI]) work(pot, 1, 'press', still(angle, 3));
  for (const angle of [Math.PI / 2, -Math.PI / 2]) work(pot, 1, 'out', still(angle, 3));
  expect(outerAt(pot.state.clay, 40, Math.PI / 2)).toBeGreaterThan(outerAt(pot.state.clay, 40, 0) * 1.25);
});

test('pinching all around makes a thin, usable pot without folding, and smoothing evens it', () => {
  const pot = start();
  const folded = work(pot, 45, 'pinch', (t) => ({ angle: t * 1.6, y: heightOf(pot.state.clay) * (0.15 + 0.8 * ((t / 9) % 1)) }));
  const rough = measure(pot.state.clay);
  expect(folded).toBe(false);
  expect(rough.height).toBeGreaterThan(9);
  expect(rough.average).toBeLessThan(1.3);
  work(pot, 20, 'smooth', (t) => ({ angle: t * 1.6, y: rough.height * (0.1 + 0.8 * ((t / 5) % 1)) }));
  expect(measure(pot.state.clay).spread).toBeLessThan(rough.spread);
});

test('a side that is pushed out too far folds after a warning', () => {
  const pot = start();
  work(pot, 25, 'pinch', (t) => ({ angle: t * 1.6, y: heightOf(pot.state.clay) * (0.2 + 0.7 * ((t / 8) % 1)) }));
  let warned = false;
  const folded = work(pot, 30, 'out', () => {
    warned ||= pot.state.strain.amount > 0.5;
    return { angle: 0, y: heightOf(pot.state.clay) * 0.8 };
  });
  expect(warned).toBe(true);
  expect(folded).toBe(true);
});

test('hard work with every tool leaves real numbers within reach', () => {
  for (const tool of ['press', 'out', 'pinch', 'smooth'] as const) {
    const pot = start();
    work(pot, 20, tool, still(2, 4));
    const { outer, inner } = wallsOf(hand(pot));
    expect(outer.every((radius, i) => Number.isFinite(radius) && radius > inner[i]! && inner[i]! > 0)).toBe(true);
    expect(widestOf(pot.state.clay)).toBeLessThan(MAX_RADIUS * 1.2);
  }
});
