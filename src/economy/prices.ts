import { volumeOf } from '../clay/clay';
import { measure } from '../clay/measure';
import { layersOf } from '../glaze/layers';
import type { Piece } from '../types';

export const START_MONEY = 30;
/** Clay at the start of the game, in cubic centimetres. One of them weighs two grams. */
export const START_CLAY = 3000;
export const BAG = { clay: 5000, price: 12 };
/** Clay found for free by a potter who has none and cannot buy any. */
export const FOUND_CLAY = 1000;

/** Places in the shared kiln each night. */
export const KILN_SPACE = 4;
export const firingFee = ({ clay }: Piece) => Math.ceil(volumeOf(clay) / 150) + 1;

/** The cheapest piece is fired for free every night, so there is always a way to go on. */
export function kilnCost(shelf: Piece[]): number {
  const fees = shelf.filter(({ isInKiln }) => isInKiln).map(firingFee);
  return fees.length === 0 ? 0 : fees.reduce((total, fee) => total + fee, 0) - Math.min(...fees);
}

export type PriceReason =
  | 'size'
  | 'unglazed'
  | 'even'
  | 'uneven'
  | 'light'
  | 'heavy'
  | 'colours'
  | 'runs'
  | 'patchy'
  | 'stuck';

export interface Price {
  total: number;
  /** What the price is made of, in coins. */
  lines: { reason: PriceReason; amount: number }[];
}

export function priceOf(piece: Piece): Price {
  const { clay, stage, damage, heat } = piece;
  const { height, width, evenness, average } = measure(clay);
  const base = Math.round(4 + 1.3 * Math.sqrt(height * width));
  const lines: Price['lines'] = [{ reason: 'size', amount: base }];
  const add = (reason: PriceReason, share: number) => lines.push({ reason, amount: Math.round(base * share) });

  if (evenness === 'even') add('even', 0.2);
  if (evenness === 'uneven') add('uneven', -0.2);
  if (average <= 0.7) add('light', 0.15);
  if (average > 1.1) add('heavy', -0.25);
  if (stage !== 'finished') {
    add('unglazed', -0.5);
  } else {
    const layers = layersOf(piece);
    if (new Set(layers.map(({ glaze }) => glaze)).size > 1) add('colours', 0.25);
    if (layers.some(({ isPatchy }) => isPatchy)) add('patchy', -0.3);
    if (!damage && layers.some(({ run }) => run * heat > 0.4)) add('runs', 0.15);
  }
  const sum = lines.reduce((total, { amount }) => total + amount, 0);
  if (damage) lines.push({ reason: 'stuck', amount: Math.round(sum * 0.25) - sum });
  return { total: Math.max(1, lines.reduce((total, { amount }) => total + amount, 0)), lines };
}
