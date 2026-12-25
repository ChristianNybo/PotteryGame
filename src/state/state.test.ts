import { beforeEach, expect, test } from 'vitest';
import { createClay, LUMPS, shape, volumeOf } from '../clay/clay';
import { BAG, kilnCost, priceOf, START_CLAY, START_MONEY } from '../economy/prices';
import { shelfSpace } from '../economy/shop';
import type { Piece } from '../types';
import { currentKiln, newPiece, spendable, useGameStore } from './gameStore';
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
  for (let i = 0; i < shelfSpace([]); i++) {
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
  useGameStore.setState(({ shelf }) => ({ shelf: shelf.map((piece) => ({ ...piece, moisture: 0 })) }));
  game().addKilnShelf();
  game().loadPiece(1, 1);
  expect(game().shelf[0]!.place).not.toBeNull();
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

test('one piece is fired for free, and the rest is paid when the day ends', () => {
  place({ moisture: 0 }, { moisture: 0 }, { moisture: 0 });
  useGameStore.setState({ money: 100 });
  expect(game().loadPiece(1, 0)).toBeNull();
  expect(spendable(game())).toBe(100);
  expect(game().loadPiece(2, 0)).toBeNull();
  const cost = kilnCost(game().shelf);
  expect(cost).toBeGreaterThan(0);
  game().endDay();
  expect(game()).toMatchObject({ money: 100 - cost, day: 2, view: 'opening' });
  expect(game().firings).toHaveLength(2);
  expect(game().shelf.map(({ stage }) => stage)).toEqual(['bisque', 'bisque', 'raw']);
  for (let i = 0; i < 2; i++) game().nextFiring();
  expect(game()).toMatchObject({ firings: [], view: 'shelf' });
});

test('a firing that cannot be paid is refused', () => {
  place({ moisture: 0 }, { moisture: 0 });
  useGameStore.setState({ money: 0 });
  expect(game().loadPiece(1, 0)).toBeNull();
  expect(game().loadPiece(2, 0)).toBe('money');
});

const dip = { glaze: 'snow', depth: 3, angle: 0, seconds: 3 } as const;

test('bisque and glaze are never fired together', () => {
  place({ moisture: 0 }, { stage: 'bisque', moisture: 0, dips: [dip] });
  expect(game().loadPiece(1, 0)).toBeNull();
  expect(game().loadPiece(2, 0)).toBe('program');
  // Changing the program takes out what does not belong in it.
  game().setProgram('glaze');
  expect(game().shelf[0]!.place).toBeNull();
  expect(game().loadPiece(2, 0)).toBeNull();
  // An empty kiln is set to what the piece needs.
  game().unloadPiece(2);
  game().openKiln(1);
  expect(game()).toMatchObject({ view: 'kiln', selectedPiece: 1, kilns: [{ program: 'bisque' }] });
});

test('kiln shelves are added, raised and removed', () => {
  place({ moisture: 0 });
  game().loadPiece(1, 0);
  expect(game().addKilnShelf()).toBe(true);
  const [posts] = currentKiln(game()).posts;
  game().changePosts(0, -20);
  expect(currentKiln(game()).posts[0]).toBe(posts);
  game().changePosts(0, 2);
  expect(currentKiln(game()).posts[0]).toBe(posts! + 2);
  game().changePosts(0, 500);
  expect(currentKiln(game()).posts[0]).toBeLessThan(60);
  expect(game().addKilnShelf()).toBe(false);
  game().removeKilnShelf();
  expect(currentKiln(game()).posts).toEqual([]);
});

test('selling pays the shown price, and unfired pots cannot be sold', () => {
  place({ stage: 'finished', moisture: 0, dips: [{ glaze: 'snow', depth: 3, angle: 0, seconds: 3 }] }, {});
  const { total } = priceOf(game().shelf[0]!, game());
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
  game().openKiln(1);
  game().endDay(() => 0.5);
  expect(game().shelf[0]!.stage).toBe('bisque');
  expect(game().loadPiece(1, 0)).toBe('unfit');
  game().startGlazing(1);
  game().addDip(1, { glaze: 'cobalt', depth: 3, angle: 0.1, seconds: 3 });
  game().openKiln(1);
  game().endDay(() => 0.5);
  expect(game().shelf[0]).toMatchObject({ stage: 'finished', damage: null });
  expect(game().sellPiece(1)).toBeGreaterThan(10);
});

test('wet clay cannot go in the kiln', () => {
  place({ moisture: 1 }, { moisture: 0.5 });
  expect(game().loadPiece(1, 0)).toBe('unfit');
  expect(game().loadPiece(2, 0)).toBeNull();
});

test('the first own kiln replaces the shared one, and two can do different firings', () => {
  place({ moisture: 0 }, { stage: 'bisque', moisture: 0, dips: [dip] });
  game().loadPiece(1, 0);
  expect(game().buyItem('smallKiln')).toBe(false);
  useGameStore.setState({ money: 2000 });
  expect(game().buyItem('smallKiln')).toBe(true);
  expect(game()).toMatchObject({ kilns: [{ id: 'smallKiln' }], shelf: [{ place: null }, { place: null }] });
  expect(game().buyItem('smallKiln')).toBe(false);
  game().openKiln(1);
  game().openKiln(2);
  expect(game()).toMatchObject({ refusal: 'program', shelf: [{ place: { kiln: 'smallKiln' } }, { place: null }] });
  game().buyItem('largeKiln');
  game().openKiln(2);
  expect(game().shelf.map((piece) => piece.place?.kiln)).toEqual(['smallKiln', 'largeKiln']);
  const text = serializeGame();
  expect(parseSave(text)).toEqual(JSON.parse(text));
  game().endDay(() => 0.5);
  expect(game().shelf.map(({ stage }) => stage)).toEqual(['bisque', 'finished']);
});

test('an own kiln can always be used, even without money', () => {
  useGameStore.setState({ owned: ['smallKiln'], kilns: [{ id: 'smallKiln', program: 'bisque', posts: [] }], kilnId: 'smallKiln', money: 1 });
  place({ moisture: 0 }, { moisture: 0 });
  expect(game().loadPiece(1, 0)).toBeNull();
  game().endDay(() => 0.5);
  expect(game()).toMatchObject({ money: 0, shelf: [{ stage: 'bisque' }, { stage: 'raw' }] });
});

test('more shelves come one after another', () => {
  useGameStore.setState({ money: 2000 });
  expect(game().buyItem('bigShelf')).toBe(false);
  expect(game().buyItem('shelf')).toBe(true);
  expect(game().buyItem('bigShelf')).toBe(true);
  expect(shelfSpace(game().owned)).toBe(20);
});

test('good pieces open better places to sell the next morning', () => {
  place({ stage: 'finished', moisture: 0, dips: [dip] });
  useGameStore.setState({ reputation: 24 });
  game().sellPiece(1);
  expect(game()).toMatchObject({ venue: 0, sales: [{ day: 1 }] });
  expect(game().reputation).toBeGreaterThanOrEqual(25);
  game().endDay(() => 0.5);
  expect(game()).toMatchObject({ venue: 1, news: { hasNewVenue: true } });
});

test('customers want something else every few days', () => {
  const { demand } = game();
  for (let i = 0; i < 5; i++) game().endDay(() => 0.5);
  expect(game().demand.shape).not.toBe(demand.shape);
  expect(game().demand.glaze).not.toBe(demand.glaze);
  expect(game().news?.hasNewDemand).toBe(true);
});

test('paint alone is enough for the glaze firing, and is saved', () => {
  place({ stage: 'bisque', moisture: 0 });
  expect(game().loadPiece(1, 0)).toBe('unfit');
  game().addStroke(1, { glaze: 'cobalt', size: 1, points: [0, 3, 1, 3] });
  game().openKiln(1);
  expect(game().shelf[0]!.place).not.toBeNull();
  const text = serializeGame();
  expect(parseSave(text)?.shelf[0]!.strokes).toEqual([{ glaze: 'cobalt', size: 1, points: [0, 3, 1, 3] }]);
  game().undoStroke(1);
  expect(game().shelf[0]!.strokes).toEqual([]);
});

test('a save from before the shop keeps its kiln', () => {
  const old = { schemaVersion: 3, wheel: null, shelf: [{ clay: pot(1), stage: 'raw', moisture: 0, place: { level: 0, x: 0, z: 0 } }], kiln: { program: 'bisque', posts: [20] } };
  expect(parseSave(JSON.stringify(old))).toMatchObject({ kilns: [{ id: 'shared', posts: [20] }], shelf: [{ place: { kiln: 'shared', level: 0 } }], owned: [] });
});
