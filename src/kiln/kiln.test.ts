import { expect, test } from 'vitest';
import { copyClay, createClay, heightOf, shape } from '../clay/clay';
import { passNight } from '../economy/night';
import { priceOf } from '../economy/prices';
import { DULL_BELOW, HEAT } from '../glaze/layers';
import { newPiece } from '../state/gameStore';
import type { Kiln, Piece } from '../types';
import { crowding, heatAt, scorchAt, warningsFor, zoneHeat } from './heat';
import { addShelf, findPlace, fitPosts, isLoaded, KILNS, levelBottom, onLevel, slideTo, wallGap, widestRadius, type Loaded } from './loading';

const clay = createClay('medium');
for (let i = 0; i < 4; i++) for (let y = 0; y < heightOf(clay); y += 0.1) shape(clay, y, 0, 0.1);
const radius = widestRadius(clay);
const glazed = (id: number, x: number, z = 0, level = 0, seconds = 3): Loaded => ({
  ...newPiece(id, clay),
  stage: 'bisque',
  moisture: 0,
  dips: [{ glaze: 'celadon', depth: heightOf(clay) - 1.5, angle: 0, seconds }],
  place: { kiln: 'shared', level, x, z },
});
const kiln = (posts: number[] = [], program: Kiln['program'] = 'glaze'): Kiln => ({ id: 'shared', program, posts });

/** Loads as many pots as possible on one level. */
function fill(on: Kiln, level: number): Piece[] {
  const pieces: Piece[] = [];
  for (let id = 1; id < 30; id++) {
    const place = findPlace(on, pieces, { ...glazed(id, 0), place: null }, level);
    if (!place) break;
    pieces.push({ ...glazed(id, 0), place });
  }
  return pieces;
}

test('a new piece gets a safe place while there is one', () => {
  const pieces: Piece[] = [];
  for (let id = 1; id <= 5; id++) {
    const place = findPlace(kiln([22]), pieces, glazed(id, 0), 0)!;
    pieces.push({ ...glazed(id, 0), place });
  }
  for (const piece of pieces.filter(isLoaded)) {
    expect(warningsFor(kiln([22]), pieces, piece)).not.toContain('kiss');
    expect(warningsFor(kiln([22]), pieces, piece)).not.toContain('scorch');
  }
});

test('pieces slide along the wall and each other, and never overlap', () => {
  const pieces = [glazed(1, 0), glazed(2, 14)];
  for (let angle = 0; angle < 6.3; angle += 0.3) {
    const place = slideTo(kiln([22]), pieces, pieces[1]!, Math.cos(angle) * 50, Math.sin(angle) * 50);
    if (!place) continue;
    expect(wallGap(kiln(), place.x, place.z, radius)).toBeGreaterThanOrEqual(0.59);
    expect(Math.hypot(place.x, place.z)).toBeGreaterThanOrEqual(radius * 2);
  }
  expect(slideTo(kiln(), pieces, pieces[1]!, 3, 0)).not.toBeNull();
});

test('posts are long enough for the tallest piece, and the lid must close', () => {
  const next = addShelf(kiln(), [glazed(1, 0)])!;
  expect(next.kiln.posts[0]).toBeGreaterThan(heightOf(clay) + 1);
  expect(levelBottom(next.kiln, 1)).toBeGreaterThan(next.kiln.posts[0]!);
  expect(fitPosts(kiln([6]), [glazed(1, 0)])!.posts[0]).toBeGreaterThan(heightOf(clay));
  expect(fitPosts(kiln([50]), [glazed(1, 0, 0, 1)])).toBeNull();
});

test('a new shelf moves pieces away from its posts', () => {
  const pieces = [glazed(1, 15, 9), glazed(2, 0, -19)];
  const next = addShelf(kiln(), pieces)!;
  expect(next.pieces).not.toEqual(pieces);
  expect(onLevel(next.pieces, next.kiln, 0)).toHaveLength(2);
});

test('the middle is hottest, and a crowded shelf is cooler', () => {
  expect(zoneHeat(kiln(), 30)).toBeGreaterThan(zoneHeat(kiln(), 3));
  expect(zoneHeat(kiln(), 30)).toBeGreaterThan(zoneHeat(kiln(), 57));
  const full = fill(kiln(), 0);
  expect(full.length).toBeGreaterThan(5);
  expect(crowding(kiln(), full, 0)).toBeGreaterThan(0.35);
  const [first] = full.filter(isLoaded);
  expect(heatAt(kiln(), full, first!)).toBeLessThan(heatAt(kiln(), [first!], first!));
});

test('loose at the bottom and tight in the middle works', () => {
  const heatOf = (level: number) => {
    const on = kiln([6, 22]);
    const full = fill(on, level).filter(isLoaded);
    return heatAt(on, full, full[0]!);
  };
  expect(heatOf(1)).toBeGreaterThan(DULL_BELOW + 0.1);
  expect(zoneHeat(kiln(), 5)).toBeGreaterThan(DULL_BELOW + 0.04);
  expect(zoneHeat(kiln(), 30) + 0.04).toBeLessThanOrEqual(HEAT.high);
});

test('elements scorch the side that faces them', () => {
  expect(scorchAt(glazed(1, 0))).toBeNull();
  const close = glazed(1, 0, KILNS.shared.radius - radius - 0.6);
  expect(scorchAt(close)?.angle).toBeCloseTo(Math.PI / 2);
  expect(scorchAt(close)?.amount).toBeCloseTo(1);
  const after = passNight([close], [kiln()], () => 0.5).shelf[0]!;
  expect(after.scorch?.amount).toBeCloseTo(1);
  const safe = passNight([glazed(1, 0)], [kiln()], () => 0.5).shelf[0]!;
  expect(priceOf(after).total).toBeLessThan(priceOf(safe).total);
});

test('glazed pieces that touch melt together, and unfired ones may touch', () => {
  const pair = [glazed(1, 0), glazed(2, radius * 2 + 0.1)];
  expect(warningsFor(kiln(), pair, pair[0]!)).toContain('kiss');
  expect(passNight(pair, [kiln()], () => 0.5).shelf.map(({ damage }) => damage?.kind)).toEqual(['kissed', 'kissed']);
  // Bare clay may touch, as long as the glaze starts where the walls are farther apart.
  const narrow = copyClay(clay);
  for (let i = 0; i < 30; i++) shape(narrow, heightOf(narrow), -0.2, 0);
  const apart = widestRadius(narrow) * 2 + 0.1;
  const dipped = (depth: number) =>
    pair.map((piece, i): Loaded => ({ ...piece, clay: narrow, place: { ...piece.place, x: i * apart }, dips: [{ ...piece.dips[0]!, depth }] }));
  expect(warningsFor(kiln(), dipped(1), dipped(1)[0]!)).not.toContain('kiss');
  expect(warningsFor(kiln(), dipped(heightOf(narrow) - 0.5), dipped(heightOf(narrow) - 0.5)[0]!)).toContain('kiss');
  const raw = pair.map((piece): Loaded => ({ ...piece, stage: 'raw', dips: [] }));
  expect(warningsFor(kiln([], 'bisque'), raw, raw[0]!)).toEqual([]);
  expect(passNight(raw, [kiln([], 'bisque')], () => 0.5).shelf.map(({ stage, damage }) => [stage, damage])).toEqual([
    ['bisque', null],
    ['bisque', null],
  ]);
});

test('nothing goes wrong without a warning', () => {
  for (const seconds of [2, 3, 4.5, 6]) {
    for (const x of [0, 12, 19.4]) {
      for (const level of [0, 1]) {
        const on = kiln([22]);
        const piece = glazed(1, x, 0, level, seconds);
        const warnings = warningsFor(on, [piece], piece);
        for (const luck of [0, 0.5, 0.999]) {
          const after = passNight([piece], [on], () => luck).shelf[0]!;
          if (after.damage) expect(warnings).toContain('stick');
          if (after.scorch) expect(warnings).toContain('scorch');
          if (after.heat < DULL_BELOW) expect(warnings).toContain('cool');
        }
      }
    }
  }
});
