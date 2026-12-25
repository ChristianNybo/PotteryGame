import { beforeEach, expect, test } from 'vitest';
import { createClay } from '../clay/clay';
import { createHandClay } from '../clay/sides';
import { priceOf } from '../economy/prices';
import { newPiece, useGameStore } from './gameStore';
import { applySave, parseSave, serializeGame } from './persistence';

const fresh = useGameStore.getState();
const get = useGameStore.getState;
beforeEach(() => useGameStore.setState(fresh, true));

test('the way of working stays the same for the next lump', () => {
  get().startLump('small', 'hand');
  expect(get()).toMatchObject({ technique: 'hand', tool: 'pinch' });
  get().saveShape(get().clay!);
  expect(get().keepPot()).toBe(true);
  expect(get().shelf[0]!.clay.sides).toBeDefined();
  expect(get().clay!.sides).toBeDefined();
});

test('reshaping a pot goes back to the place where it was made', () => {
  useGameStore.setState({ shelf: [newPiece(1, createHandClay('small')), newPiece(2, createClay('small'))] });
  get().reshapePiece(1);
  expect(get()).toMatchObject({ technique: 'hand', tool: 'pinch', view: 'wheel' });
  get().reshapePiece(2);
  expect(get()).toMatchObject({ technique: 'wheel', tool: 'shape' });
  expect(get().shelf[0]!.clay.sides).toBeDefined();
});

test('hand-built pots survive saving, on the board and on the shelf', () => {
  get().startLump('medium', 'hand');
  get().saveShape(get().clay!);
  get().keepPot();
  const save = parseSave(serializeGame())!;
  expect(save).toMatchObject({ technique: 'hand', wheel: null });
  applySave(save);
  expect(get().clay!.sides).toBeDefined();
  expect(get().tool).toBe('pinch');
  const [before, after] = [createHandClay('medium').sides!, get().shelf[0]!.clay.sides!];
  after.out.forEach((value, i) => expect(value).toBeCloseTo(before.out[i]!, 2));
});

test('a save from before hand building opens on the wheel, and damaged sides are skipped', () => {
  const save = JSON.parse(serializeGame()) as Record<string, unknown>;
  delete save.technique;
  const broken = createHandClay('small');
  broken.sides!.out.pop();
  save.shelf = [newPiece(1, broken), newPiece(2, createClay('small'))];
  const parsed = parseSave(JSON.stringify(save))!;
  expect(parsed.technique).toBe('wheel');
  expect(parsed.shelf).toHaveLength(1);
  expect(parsed.clayStock).toBe(fresh.clayStock);
});

test('customers pay extra for hand-built pots', () => {
  const reasons = priceOf({ ...newPiece(1, createHandClay('small')), stage: 'bisque' }).lines.map(({ reason }) => reason);
  expect(reasons).toContain('handbuilt');
});
