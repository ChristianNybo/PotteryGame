import { expect, test } from 'vitest';
import { newPiece } from '../state/gameStore';
import type { Clay } from '../types';
import { castOf, judgeWall, mouldProblem, partsFor, wallAfter } from './casting';
import { createClay, heightOf, thicknessAt, volumeOf } from './clay';
import { crackRisk } from './drying';
import { measure } from './measure';
import { createHandClay, push, wallsOf } from './sides';

/** A pot with this radius at each height, from 0 at the foot to 1 at the rim. */
function pot(radiusAt: (t: number) => number): Clay {
  const clay = createClay('medium');
  clay.radius = clay.radius.map((_, i) => radiusAt(i / 55));
  clay.height = clay.height.map(() => 12 / 56);
  clay.volume = clay.radius.map((radius, i) => Math.PI * clay.height[i]! * (radius ** 2 - (radius - 0.6) ** 2));
  return clay;
}
const bowl = pot((t) => 5 + 4 * t);
const vase = pot((t) => 5 + 3 * Math.sin(t * Math.PI));

test('only pots that widen upwards fit in a mould of one piece', () => {
  expect(partsFor(bowl)).toBe(1);
  expect(partsFor(vase)).toBe(2);
});

test('the wall grows slower and slower, from too thin to too thick', () => {
  expect(wallAfter(4) - wallAfter(0)).toBeGreaterThan(wallAfter(8) - wallAfter(4));
  expect([1, 5, 10, 25].map((seconds) => judgeWall(wallAfter(seconds)))).toEqual(['tears', 'thin', 'good', 'thick']);
});

test('a casting has the outside of the original, and a wall that is the same everywhere', () => {
  for (const original of [bowl, vase]) {
    const cast = castOf({ clay: original }, 0.5);
    expect(cast.radius).toEqual(original.radius);
    expect(heightOf(cast)).toBeCloseTo(heightOf(original));
    for (const ring of [0, 20, 55]) expect(thicknessAt(cast, ring)).toBeCloseTo(0.5);
    expect(volumeOf(castOf({ clay: original }, 0.8))).toBeGreaterThan(volumeOf(cast));
    expect(crackRisk(newPiece(1, cast), 'warm')).toBe('safe');
  }
});

test('a hand-built original keeps its shape, and its casting is even on all sides', () => {
  const clay = createHandClay('medium') as Parameters<typeof push>[0];
  push(clay, { angle: 1, y: 3 }, 1, 1);
  const cast = castOf({ clay }, 0.5);
  const [before, after] = [wallsOf(clay), wallsOf(cast as typeof clay)];
  expect(after.outer).toEqual(before.outer);
  after.outer.forEach((radius, i) => expect(Math.abs(radius - after.inner[i]! - 0.5)).toBeLessThan(0.05));
  expect(measure(cast).evenness).toBe('even');
});

test('soft pots and narrow necks cannot be copied', () => {
  expect(mouldProblem(newPiece(1, bowl))).toBe('soft');
  expect(mouldProblem({ ...newPiece(1, bowl), moisture: 0 })).toBeNull();
  expect(mouldProblem({ ...newPiece(1, pot((t) => 5 - 3.6 * t)), moisture: 0 })).toBe('narrow');
});
