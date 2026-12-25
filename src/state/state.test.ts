import { beforeEach, expect, test } from 'vitest';
import { createClay, LUMPS, shape, volumeOf } from '../clay/clay';
import { BAG, KILN_SPACE, kilnCost, priceOf, START_CLAY, START_MONEY } from '../economy/prices';
import type { Piece } from '../types';
import { newPiece, SHELF_SPACE, spendable, useGameStore } from './gameStore';
import { BACKUP_KEY, loadGame, parseSave, SAVE_KEY, saveGame, serializeGame } from './persistence';

function fakeStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  } as Storage;
}
const reset = () => useGameStore.setState(useGameStore.getInitialState(), true);
const game = () => useGameStore.getState();
const pot = (width: number) => {
  const clay = createClay('medium');
  shape(clay, 3, width, 0.5);
  return clay;
};
beforeEach(reset);

test('only a shaped pot can be kept, and a new lump follows it', () => {
  expect(game().keepPot()).toBe(false);
  game().saveShape(pot(1));
  expect(game().keepPot()).toBe(true);
  expect(game()).toMatchObject({ isShaped: false, shelf: [{ id: 1 }] });
});

test('a folded pot cannot be kept', () => {
  game().saveShape(pot(1));
  game().fold('thin');
  expect(game().keepPot()).toBe(false);
  game().startLump('small');
  expect(game()).toMatchObject({ collapse: null, claySize: 'small' });
});

test('the shelf has limited room', () => {
  useGameStore.setState({ clayStock: 1e5 });
  for (let i = 0; i < SHELF_SPACE; i++) {
    game().saveShape(pot(0.1 * i));
    expect(game().keepPot()).toBe(true);
  }
  game().saveShape(pot(1));
  expect(game().keepPot()).toBe(false);
  expect(game().isShaped).toBe(true);
});

test('reshaping a pot swaps it with the one on the wheel', () => {
  const [first, second] = [pot(1), pot(2)];
  game().saveShape(first);
  game().keepPot();
  game().saveShape(second);
  game().reshapePiece(1);
  expect(game().clay).toBe(first);
  expect(game().shelf.map(({ clay }) => clay)).toEqual([second]);
  // A fresh lump is not worth keeping.
  game().startLump('medium');
  game().reshapePiece(game().shelf[0]!.id);
  expect(game()).toMatchObject({ clay: second, shelf: [] });
});

test('a saved game comes back', () => {
  const storage = fakeStorage();
  game().startLump('large');
  game().saveShape(pot(1));
  game().keepPot();
  game().saveShape(pot(2));
  game().endDay(() => 0.99);
  game().toggleKiln(1);
  saveGame(storage);
  const before = serializeGame();
  reset();
  expect(loadGame(storage)).toBe(true);
  expect(serializeGame()).toBe(before);
  expect(game()).toMatchObject({ claySize: 'large', isShaped: true });
});

test.each(['{broken', 'null', '{"schemaVersion":99,"shelf":[]}'])('keeps a copy of unreadable save %s', (text) => {
  const storage = fakeStorage({ [SAVE_KEY]: text });
  expect(loadGame(storage)).toBe(false);
  expect(storage.getItem(BACKUP_KEY)).toBe(text);
});

test('damaged pots are skipped and the rest are kept', () => {
  const good = pot(1);
  const save = parseSave(
    JSON.stringify({
      schemaVersion: 1,
      wheel: { ...good, radius: good.radius.map(() => 0.1) },
      claySize: 'huge',
      shelf: [{ id: 1, clay: { ...good, height: [1] } }, null, { id: 2, clay: good }],
    }),
  );
  expect(save).toMatchObject({ wheel: null, claySize: 'medium', shelf: [{ id: 1, clay: good }] });
});

test('a save from before there were days still opens', () => {
  const storage = fakeStorage({
    [SAVE_KEY]: JSON.stringify({ schemaVersion: 1, wheel: null, claySize: 'small', shelf: [{ id: 4, clay: pot(1) }] }),
  });
  expect(loadGame(storage)).toBe(true);
  expect(game()).toMatchObject({ day: 1, money: START_MONEY, claySize: 'small', shelf: [{ stage: 'raw', moisture: 1 }] });
});

const allClay = () => {
  const { clay, clayStock, shelf } = game();
  return clayStock + (clay ? volumeOf(clay) : 0) + shelf.reduce((total, piece) => total + volumeOf(piece.clay), 0);
};
const place = (...pieces: Partial<Piece>[]) =>
  useGameStore.setState({ shelf: pieces.map((piece, i) => ({ ...newPiece(i + 1, pot(1)), ...piece })) });

test('unfired clay is never lost', () => {
  expect(allClay()).toBeCloseTo(START_CLAY);
  game().startLump('large');
  game().saveShape(pot(1));
  // The test pot is a medium one, so put the right shape on the wheel.
  game().startLump('medium');
  game().saveShape(pot(1));
  game().keepPot();
  game().startLump('small');
  game().reshapePiece(1);
  game().keepPot();
  game().discardPiece(1);
  expect(allClay()).toBeCloseTo(START_CLAY - (LUMPS.large - LUMPS.medium));
});

test('an empty bag leaves the wheel empty until clay is bought', () => {
  useGameStore.setState({ clayStock: 0 });
  game().saveShape(pot(1));
  game().keepPot();
  expect(game().clay).toBeNull();
  expect(game().startLump('small')).toBe(false);
  expect(game().buyClay()).toBe(true);
  expect(game()).toMatchObject({ money: START_MONEY - BAG.price });
  expect(game().clay).not.toBeNull();
});

test('the kiln has limited room, one piece is free, and the rest is paid when the day ends', () => {
  place(...Array.from({ length: KILN_SPACE + 1 }, () => ({ moisture: 0 })));
  useGameStore.setState({ money: 100 });
  expect(game().toggleKiln(1)).toBe(true);
  expect(spendable(game())).toBe(100);
  for (let id = 2; id <= KILN_SPACE; id++) expect(game().toggleKiln(id)).toBe(true);
  expect(game().toggleKiln(KILN_SPACE + 1)).toBe(false);
  const cost = kilnCost(game().shelf);
  expect(cost).toBeGreaterThan(0);
  game().endDay();
  expect(game()).toMatchObject({ money: 100 - cost, day: 2, view: 'kiln' });
  expect(game().firings).toHaveLength(KILN_SPACE);
  for (let i = 0; i < KILN_SPACE; i++) game().nextFiring();
  expect(game()).toMatchObject({ firings: [], view: 'shelf' });
});

test('a firing that cannot be paid is refused', () => {
  place({ moisture: 0 }, { moisture: 0 });
  useGameStore.setState({ money: 0 });
  expect(game().toggleKiln(1)).toBe(true);
  expect(game().toggleKiln(2)).toBe(false);
});

test('selling pays the shown price, and unfired pots cannot be sold', () => {
  place({ stage: 'finished', moisture: 0, dips: [{ glaze: 'snow', depth: 3, angle: 0, seconds: 3 }] }, {});
  const { total } = priceOf(game().shelf[0]!);
  expect(game().sellPiece(1)).toBe(total);
  expect(game().sellPiece(2)).toBe(0);
  expect(game()).toMatchObject({ money: START_MONEY + total, shelf: [{ id: 2 }] });
});

test('a potter with nothing left finds some clay', () => {
  useGameStore.setState({ clay: null, clayStock: 0, money: 0 });
  game().endDay();
  expect(game().news?.hasFoundClay).toBe(true);
  expect(game().clay).not.toBeNull();
});

test('a pot goes from clay to sold', () => {
  game().saveShape(pot(1));
  game().keepPot();
  while (game().shelf[0]!.moisture > 0) game().endDay(() => 0.99);
  expect(game().toggleKiln(1)).toBe(true);
  game().endDay(() => 0.5);
  expect(game().shelf[0]!.stage).toBe('bisque');
  expect(game().toggleKiln(1)).toBe(false);
  game().startGlazing(1);
  game().addDip(1, { glaze: 'cobalt', depth: 3, angle: 0.1, seconds: 3 });
  expect(game().toggleKiln(1)).toBe(true);
  game().endDay(() => 0.5);
  expect(game().shelf[0]).toMatchObject({ stage: 'finished', damage: null });
  expect(game().sellPiece(1)).toBeGreaterThan(10);
});

test('wet clay cannot go in the kiln', () => {
  place({ moisture: 1 }, { moisture: 0.5 });
  expect(game().toggleKiln(1)).toBe(false);
  expect(game().toggleKiln(2)).toBe(true);
});
