import { expect, test } from 'vitest';
import { createClay, heightOf, shape, smooth } from '../clay/clay';
import { crackChance, crackRisk, nightsLeft } from '../clay/drying';
import { measure } from '../clay/measure';
import { HEAT, judgeCoat, outlookOf } from '../glaze/layers';
import { meltedColor } from '../glaze/catalog';
import { newPiece } from '../state/gameStore';
import { GLAZES, type Dip, type Piece } from '../types';
import type { Kiln, Place } from '../types';
import { passNight } from './night';
import { FIRST_DEMAND, repeatLoss, rememberSale, type Market } from './market';
import { priceOf } from './prices';
import { paintedShare } from '../glaze/strokes';

const even = createClay('medium');
for (let i = 0; i < 4; i++) for (let y = 0; y < heightOf(even); y += 0.1) shape(even, y, 0, 0.1);
for (let i = 0; i < 600; i++) smooth(even, (heightOf(even) * (i % 20)) / 20, 1);
const uneven = createClay('medium');
for (let i = 0; i < 40; i++) shape(uneven, heightOf(uneven), 0, 0.3);

const piece = (changes: Partial<Piece> = {}): Piece => ({ ...newPiece(1, even), ...changes });
const dip = (changes: Partial<Dip> = {}): Dip => ({ glaze: 'celadon', depth: 6, angle: 0, seconds: 3, ...changes });
const glazed = (...dips: Dip[]) => piece({ stage: 'bisque', moisture: 0, dips });

const kilnFor = (program: Kiln['program']): Kiln => ({ id: 'shared', program, posts: [16] });
const at = (x: number, level = 1): Place => ({ kiln: 'shared', level, x, z: 0 });

test('cracks need both fast drying and uneven walls', () => {
  expect(measure(even).evenness).toBe('even');
  expect(measure(uneven).evenness).toBe('uneven');
  expect(crackRisk(piece(), 'shelf')).toBe('safe');
  expect(crackRisk(piece({ clay: uneven }), 'covered')).toBe('safe');
  expect(crackRisk(piece({ clay: uneven }), 'warm')).toBe('likely');
  expect(crackChance(uneven, 'warm')).toBeGreaterThan(crackChance(uneven, 'shelf'));
});

test('patience is slower', () => {
  const nights = (['warm', 'shelf', 'covered'] as const).map((method) => nightsLeft(piece(), method));
  expect(nights).toEqual([1, 2, 4]);
});

test('a night dries, cracks and fires', () => {
  const dry = passNight([piece({ drying: 'warm' })], [kilnFor('bisque')], () => 0.99);
  expect(dry.dried).toHaveLength(1);
  const crack = passNight([piece({ clay: uneven, drying: 'warm' })], [kilnFor('bisque')], () => 0);
  expect(crack.shelf[0]!.damage).toMatchObject({ kind: 'crack' });
  // A cracked piece stays as it is.
  expect(passNight(crack.shelf, [kilnFor('bisque')], () => 0).shelf).toEqual(crack.shelf);
});

test('only damp clay bursts in the kiln', () => {
  const fire = (moisture: number, luck: number) => passNight([piece({ moisture, place: at(0) })], [kilnFor('bisque')], () => luck).firings[0]!.after;
  expect(fire(0, 0)).toMatchObject({ stage: 'bisque', place: null });
  expect(fire(0.5, 0.2)).toBeNull();
});

test('time in the glaze decides how thick it gets', () => {
  expect([0.5, 3, 5].map((seconds) => judgeCoat('celadon', seconds))).toEqual(['thin', 'good', 'thick']);
  expect(judgeCoat('honey', 3)).toBe('thick');
});

test('the outlook says what will go wrong', () => {
  const tall = heightOf(even);
  expect(outlookOf(glazed())).toBe('bare');
  expect(outlookOf(glazed(dip()))).toBe('good');
  expect(outlookOf(glazed(dip({ seconds: 0.6 })))).toBe('patchy');
  expect(outlookOf(glazed(dip({ seconds: 5 })))).toBe('runs');
  expect(outlookOf(glazed(dip({ depth: tall + 1 })))).toBe('covers-foot');
  expect(outlookOf({ ...glazed(dip({ depth: tall + 1 })), isFootWiped: true })).toBe('good');
  expect(outlookOf({ ...glazed(dip({ depth: tall + 1, seconds: 6 })), isFootWiped: true })).toBe('sticks');
  // Two good layers are too thick where they overlap near the foot.
  expect(outlookOf(glazed(dip({ depth: tall - 2 }), dip({ depth: tall - 2, glaze: 'snow' })))).toBe('sticks');
  // A tilted dip reaches lower on one side.
  expect(outlookOf(glazed(dip({ depth: tall - 1, angle: 0.4 })))).toBe('covers-foot');
});

test('the kiln does what the outlook promised, in hot and cool places', () => {
  const [safe, bad] = [glazed(dip()), glazed(dip({ depth: heightOf(even) }))];
  for (const luck of [0, 0.5, 0.999]) {
    const night = passNight([safe, bad].map((item, i) => ({ ...item, id: i, place: at(i * 16 - 8) })), [kilnFor('glaze')], () => luck);
    expect(night.shelf.map(({ damage }) => damage?.kind ?? null)).toEqual([null, 'stuck']);
    expect(night.shelf[0]!.heat).toBeGreaterThanOrEqual(HEAT.low);
    expect(night.shelf[0]!.heat).toBeLessThanOrEqual(HEAT.high);
  }
});

test('better work costs more, and the lines add up', () => {
  const finished = (changes: Partial<Piece>) => priceOf(piece({ stage: 'finished', moisture: 0, dips: [dip()], ...changes }));
  const plain = finished({});
  expect(finished({ dips: [dip({ depth: 4 }), dip({ glaze: 'cobalt', depth: 9 })] }).total).toBeGreaterThan(plain.total);
  expect(finished({ damage: { kind: 'stuck' } }).total).toBeLessThan(plain.total / 3);
  expect(finished({ stage: 'bisque', dips: [] }).total).toBeLessThan(plain.total);
  expect(plain.lines.reduce((total, { amount }) => total + amount, 0)).toBe(plain.total);
});

test('every pair of glazes has a colour', () => {
  for (const a of GLAZES) for (const b of GLAZES) expect(meltedColor(a, b)).toMatch(/^#[0-9a-f]{6}$/);
});

test('customers pay more for what they want, and less for the same thing again', () => {
  const cobalt = piece({ stage: 'finished', moisture: 0, dips: [dip({ glaze: 'cobalt' })] });
  const market: Market = { day: 3, demand: { ...FIRST_DEMAND, shape: 'plate' }, sales: [], venue: 0 };
  expect(priceOf(cobalt, market).total).toBeGreaterThan(priceOf(cobalt).total);
  const later = { ...market, sales: rememberSale(cobalt, { ...market, sales: rememberSale(cobalt, market) }) };
  expect(priceOf(cobalt, later).total).toBeLessThan(priceOf(cobalt, market).total);
  expect(repeatLoss(piece({ ...cobalt, dips: [dip()] }), later)).toBe(0);
  expect(repeatLoss(cobalt, { ...later, day: 20 })).toBe(0);
  expect(priceOf(cobalt, { ...market, venue: 3 }).total).toBeGreaterThan(priceOf(cobalt, market).total);
});

test('paint is measured, and pays off on a glazed pot', () => {
  const tall = heightOf(even);
  const band = { glaze: 'cobalt' as const, size: 1, points: Array.from({ length: 41 }, (_, i) => [(i * Math.PI) / 20, tall / 2]).flat() };
  const share = paintedShare(even, [band]);
  expect(share).toBeGreaterThan(1.8 / tall);
  expect(share).toBeLessThan(3.5 / tall);
  const total = (changes: Partial<Piece>) => priceOf(piece({ stage: 'finished', moisture: 0, ...changes })).total;
  expect(total({ dips: [dip()], strokes: [band] })).toBeGreaterThan(total({ dips: [dip()] }));
  // One stripe is not a glaze.
  expect(total({ strokes: [band] })).toBeLessThan(total({ dips: [dip()] }));
});
