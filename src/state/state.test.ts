import { beforeEach, expect, test } from 'vitest';
import { createClay, shape } from '../clay/clay';
import { SHELF_SPACE, useGameStore } from './gameStore';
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
