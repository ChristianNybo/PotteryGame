import { beforeEach, expect, test } from 'vitest';
import { CASTS_A_DAY, MOST_MOULDS, MOULD_LIFE, PLASTER } from '../clay/casting';
import { createClay, volumeOf } from '../clay/clay';
import { priceOf } from '../economy/prices';
import { castRefusal, newPiece, useGameStore } from './gameStore';
import { applySave, parseSave, serializeGame } from './persistence';

const fresh = useGameStore.getInitialState();
const game = useGameStore.getState;
/** An own pot that is dry, with everything that is needed to copy it. */
beforeEach(() =>
  useGameStore.setState({ ...fresh, owned: ['casting'], money: 100, clayStock: 9000, shelf: [{ ...newPiece(1, createClay('medium')), moisture: 0 }] }, true),
);

test('a mould costs money and leaves the original on the shelf', () => {
  expect(game().makeMould(1)).toBe(true);
  expect(game()).toMatchObject({ money: 100 - PLASTER[1], view: 'casting', mouldId: 1, moulds: [{ parts: 1, left: MOULD_LIFE }] });
  expect(game().shelf).toHaveLength(1);
});

test('a mould needs the casting table, a pot that is not soft, and money', () => {
  useGameStore.setState({ owned: [] });
  expect(game().makeMould(1)).toBe(false);
  useGameStore.setState({ owned: ['casting'], money: 3 });
  expect(game().makeMould(1)).toBe(false);
  useGameStore.setState({ money: 100, shelf: [newPiece(1, createClay('medium'))] });
  expect(game().makeMould(1)).toBe(false);
});

test('a casting takes clay from the bag, and is worth less than an original', () => {
  game().makeMould(1);
  expect(game().openMould(0.55)).toBe(true);
  const copy = game().shelf[1]!;
  expect(copy).toMatchObject({ mouldParts: 1, stage: 'raw' });
  expect(game().clayStock).toBeCloseTo(9000 - volumeOf(copy.clay));
  expect(priceOf(copy).total).toBeLessThan(priceOf({ ...copy, mouldParts: 0 }).total);
  expect(game().makeMould(copy.id)).toBe(false);
});

test('a thin casting tears and costs no clay, but still wears the mould', () => {
  game().makeMould(1);
  expect(game().openMould(0.2)).toBe(false);
  expect(game()).toMatchObject({ clayStock: 9000, moulds: [{ left: MOULD_LIFE - 1, soaked: 1 }] });
  expect(game().shelf).toHaveLength(1);
});

test('soaked plaster has to dry overnight', () => {
  game().makeMould(1);
  for (let i = 0; i < CASTS_A_DAY; i++) game().openMould(0.55);
  expect(castRefusal(game())).toBe('soaked');
  expect(game().openMould(0.55)).toBe(false);
  game().endDay(() => 0.99);
  expect(castRefusal(game())).toBeNull();
});

test('casting stops without clay or room', () => {
  game().makeMould(1);
  useGameStore.setState({ clayStock: 50 });
  expect(castRefusal(game())).toBe('clay');
  useGameStore.setState({ shelf: Array.from({ length: 12 }, (_, i) => newPiece(i + 1, createClay('small'))) });
  expect(castRefusal(game())).toBe('shelf');
});

test('moulds and copies survive saving, without the ones that are worn out or damaged', () => {
  for (let i = 0; i < MOST_MOULDS + 1; i++) game().makeMould(1);
  expect(game().moulds).toHaveLength(MOST_MOULDS);
  game().openMould(0.55);
  useGameStore.setState(({ moulds }) => ({ moulds: moulds.map((mould, i) => (i === 0 ? { ...mould, left: 0 } : mould)) }));
  const text = serializeGame();
  const save = parseSave(text)!;
  expect(save.moulds).toHaveLength(MOST_MOULDS - 1);
  expect(save.moulds.at(-1)).toMatchObject({ left: MOULD_LIFE - 1, soaked: 1 });
  expect(save.shelf[1]).toMatchObject({ mouldParts: 1 });
  applySave(save);
  const broken = JSON.parse(text) as { moulds: { clay: { radius: number[] } }[] };
  broken.moulds[0]!.clay.radius = [1];
  expect(parseSave(JSON.stringify(broken))!.moulds).toHaveLength(MOST_MOULDS - 2);
});
