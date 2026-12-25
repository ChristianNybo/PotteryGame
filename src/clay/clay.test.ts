import { expect, test } from 'vitest';
import { CLAY_SIZES, type Clay } from '../types';
import { createClay, heightOf, innerRadius, MAX_HEIGHT, MAX_RADIUS, MIN_INNER, shape, smooth, sum, thicknessAt } from './clay';
import { measure, nameShape } from './measure';
import { slumped, strainOf, WOBBLE_FROM } from './strength';

/** One steady pull from the foot to the rim. */
function pull(clay: Clay) {
  for (let y = 0; y < heightOf(clay); y += 0.1) shape(clay, y, 0, 0.1);
}
const cylinder = (size: (typeof CLAY_SIZES)[number], thickness: number) => {
  const clay = createClay(size);
  for (let i = 0; i < 40 && measure(clay).average > thickness; i++) pull(clay);
  // A quick once-over, as any potter would do.
  for (let i = 0; i < 60; i++) smooth(clay, (heightOf(clay) * (i % 20)) / 20, 0.5);
  return clay;
};

test.each(CLAY_SIZES)('a %s lump starts solid and even', (size) => {
  const clay = createClay(size);
  expect(strainOf(clay).amount).toBeLessThan(0.1);
  expect(measure(clay).evenness).toBe('even');
});

test('pulling up makes the wall higher and thinner, with the same clay', () => {
  const clay = createClay('medium');
  const [height, volume, thickness] = [heightOf(clay), sum(clay.volume), measure(clay).average];
  pull(clay);
  expect(heightOf(clay)).toBeGreaterThan(height * 1.2);
  expect(measure(clay).average).toBeLessThan(thickness);
  expect(sum(clay.volume)).toBeCloseTo(volume);
});

test('widening makes the wall thinner, and narrowing makes it thicker', () => {
  const [wide, narrow] = [cylinder('medium', 0.8), cylinder('medium', 0.8)];
  const before = thicknessAt(wide, 40);
  const y = heightOf(wide) * 0.7;
  shape(wide, y, 2, 0);
  shape(narrow, y, -1.5, 0);
  expect(thicknessAt(wide, 40)).toBeLessThan(before);
  expect(thicknessAt(narrow, 40)).toBeGreaterThan(before);
});

test('pressing down makes the wall lower and thicker', () => {
  const clay = cylinder('medium', 0.7);
  const { height, average } = measure(clay);
  for (let i = 0; i < 20; i++) shape(clay, height / 2, 0, -0.3);
  expect(measure(clay).height).toBeLessThan(height);
  expect(measure(clay).average).toBeGreaterThan(average);
});

test('steady pulls give a fairly even pot, and one-sided ones do not', () => {
  expect(measure(cylinder('medium', 0.7)).evenness).not.toBe('uneven');
  const clay = createClay('medium');
  for (let i = 0; i < 40; i++) shape(clay, heightOf(clay), 0, 0.3);
  expect(measure(clay).evenness).toBe('uneven');
});

test('smoothing evens out the wall without losing clay', () => {
  const clay = createClay('medium');
  for (let i = 0; i < 30; i++) shape(clay, heightOf(clay) * 0.8, 0.05, 0.3);
  const volume = sum(clay.volume);
  const spread = () => Math.max(...clay.radius.map((_, i) => thicknessAt(clay, i))) - measure(clay).thinnest;
  const before = spread();
  for (let i = 0; i < 400; i++) smooth(clay, (heightOf(clay) * (i % 20)) / 20, 1);
  expect(spread()).toBeLessThan(before * 0.6);
  expect(sum(clay.volume)).toBeCloseTo(volume);
});

test.each(CLAY_SIZES)('a sensible %s cylinder stands, and a paper-thin one does not', (size) => {
  const good = cylinder(size, 0.6);
  expect(strainOf(good).amount).toBeLessThan(WOBBLE_FROM);
  const thin = createClay('small');
  for (let i = 0; i < 40 && strainOf(thin).amount <= 1; i++) pull(thin);
  expect(strainOf(thin)).toMatchObject({ cause: 'thin' });
  expect(strainOf(thin).amount).toBeGreaterThan(1);
});

test('a wall that leans far out under a heavy rim is the weak place', () => {
  const clay = cylinder('large', 0.9);
  clay.radius = clay.radius.map((r, i) => r + 7 / (1 + Math.exp((20 - i) * 1.2)));
  expect(strainOf(clay)).toMatchObject({ cause: 'lean' });
  expect(strainOf(clay).amount).toBeGreaterThan(1);
});

test('wild shaping never breaks the shape', () => {
  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const clay = createClay('large');
  for (let i = 0; i < 5000; i++) {
    const y = random() * heightOf(clay);
    if (random() < 0.2) smooth(clay, y, random());
    else shape(clay, y, (random() - 0.5) * 2, (random() - 0.45) * 2);
  }
  for (const pot of [clay, slumped(clay, random)]) {
    pot.radius.forEach((r, i) => {
      expect(Number.isFinite(r) && Number.isFinite(innerRadius(pot, i))).toBe(true);
      expect(thicknessAt(pot, i)).toBeGreaterThan(0);
    });
  }
  clay.radius.forEach((r, i) => {
    expect(r).toBeLessThanOrEqual(MAX_RADIUS);
    // The foot can close a little more, where the floor limits it.
    if (i > 0) expect(innerRadius(clay, i)).toBeGreaterThanOrEqual(MIN_INNER - 0.01);
  });
  expect(heightOf(clay)).toBeLessThanOrEqual(MAX_HEIGHT + 0.5);
  expect(sum(clay.volume)).toBeCloseTo(sum(createClay('large').volume));
});

test('shapes get everyday names', () => {
  const tall = cylinder('medium', 0.55);
  expect(nameShape(tall)).toBe('vase');
  const bowl = cylinder('medium', 1);
  bowl.radius = bowl.radius.map((r, i) => r + i * 0.06);
  expect(nameShape(bowl)).toBe('bowl');
});
