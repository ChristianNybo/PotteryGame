import { volumeOf } from '../clay/clay';
import { measure, nameShape } from '../clay/measure';
import { isHandBuilt } from '../clay/sides';
import { DULL_BELOW, hottestSide, layersOf } from '../glaze/layers';
import { paintedShare } from '../glaze/strokes';
import { inKiln } from '../kiln/loading';
import { KILN_IDS, type KilnId, type Piece } from '../types';
import { mainGlaze, repeatLoss, VENUES, WANTED, type Market } from './market';

export const START_MONEY = 30;
/** Clay at the start of the game, in cubic centimetres. One of them weighs two grams. */
export const START_CLAY = 3000;
export const BAG = { clay: 5000, price: 12 };
/** Clay found for free by a potter who has none and cannot buy any. */
export const FOUND_CLAY = 1000;

/** What the shared kiln costs for one piece. */
export const firingFee = ({ clay }: Piece) => Math.ceil(volumeOf(clay) / 150) + 1;

/** Electricity for one firing in an own kiln, however full it is. */
export const POWER: Record<Exclude<KilnId, 'shared'>, number> = { smallKiln: 4, largeKiln: 9 };

/** In the shared kiln the cheapest piece is fired for free every night, so there is always a way to go on. */
export function costOf(id: KilnId, shelf: Piece[]): number {
  const loaded = inKiln(shelf, { id });
  if (loaded.length === 0) return 0;
  if (id !== 'shared') return POWER[id];
  const fees = loaded.map(firingFee);
  return fees.reduce((total, fee) => total + fee, 0) - Math.min(...fees);
}
/** What tonight costs, for all kilns together. */
export const kilnCost = (shelf: Piece[]) => KILN_IDS.reduce((total, id) => total + costOf(id, shelf), 0);

export type PriceReason =
  | 'size'
  | 'unglazed'
  | 'even'
  | 'uneven'
  | 'copy'
  | 'seam'
  | 'handbuilt'
  | 'light'
  | 'heavy'
  | 'colours'
  | 'painted'
  | 'runs'
  | 'patchy'
  | 'scorched'
  | 'dull'
  | 'stuck'
  | 'kissed'
  | 'wantedShape'
  | 'wantedGlaze'
  | 'repeat'
  | 'venue';

export interface Price {
  total: number;
  /** What the price is made of, in coins. */
  lines: { reason: PriceReason; amount: number }[];
}

/** Painted glaze counts as a full coat above this share. */
export const FULL_COAT = 0.5;

/** What a piece sells for. Without a market it is what the piece itself is worth. */
export function priceOf(piece: Piece, market?: Market): Price {
  const { clay, stage, damage, heat, scorch } = piece;
  const { height, width, evenness, average } = measure(clay);
  const base = Math.round(4 + 1.3 * Math.sqrt(height * width));
  const lines: Price['lines'] = [{ reason: 'size', amount: base }];
  const add = (reason: PriceReason, share: number) => lines.push({ reason, amount: Math.round(base * share) });

  if (evenness === 'even') add('even', 0.2);
  if (evenness === 'uneven') add('uneven', -0.2);
  if (piece.mouldParts > 0) add('copy', -0.35);
  if (piece.mouldParts === 2) add('seam', -0.1);
  // Customers like that no two are the same.
  if (isHandBuilt(clay) && piece.mouldParts === 0) add('handbuilt', 0.25);
  if (average <= 0.7) add('light', 0.15);
  if (average > 1.1) add('heavy', -0.25);
  if (stage !== 'finished') {
    add('unglazed', -0.5);
  } else {
    const layers = layersOf(piece);
    const painted = paintedShare(clay, piece.strokes);
    const hasCoat = layers.length > 0 || painted >= FULL_COAT;
    if (new Set([...layers, ...piece.strokes].map(({ glaze }) => glaze)).size > 1) add('colours', 0.25);
    if (painted > 0.02 && hasCoat) add('painted', 0.2);
    if (!hasCoat || layers.some(({ isPatchy }) => isPatchy)) add('patchy', -0.3);
    if (!damage && layers.some(({ run }) => run * hottestSide(piece) > 0.4)) add('runs', 0.15);
    if (scorch) add('scorched', -0.1 - 0.25 * scorch.amount);
    if (heat < DULL_BELOW) add('dull', -0.2);
  }
  if (market) {
    if (nameShape(clay) === market.demand.shape) add('wantedShape', WANTED);
    if (stage === 'finished' && mainGlaze(piece) === market.demand.glaze) add('wantedGlaze', WANTED);
    const loss = repeatLoss(piece, market);
    if (loss > 0) add('repeat', -loss);
    const { bonus } = VENUES[market.venue]!;
    if (bonus > 0) add('venue', bonus);
  }
  const sum = lines.reduce((total, { amount }) => total + amount, 0);
  if (damage && damage.kind !== 'crack') lines.push({ reason: damage.kind, amount: Math.round(sum * 0.25) - sum });
  return { total: Math.max(1, lines.reduce((total, { amount }) => total + amount, 0)), lines };
}
