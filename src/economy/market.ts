import { nameShape } from '../clay/measure';
import type { GlazeId, Piece, ShapeName } from '../types';

/** What customers ask for right now. */
export interface Demand {
  shape: ShapeName;
  glaze: GlazeId;
  /** The day when they start to want something else. */
  until: number;
}

export interface Sale {
  design: string;
  day: number;
}

export interface Market {
  day: number;
  demand: Demand;
  /** Recent sales. The same design over and over gets cheaper. */
  sales: Sale[];
  /** Index in `VENUES`. */
  venue: number;
}

/** Places to sell. Each opens the morning after the reputation is high enough, and pays a little more. */
export const VENUES = [
  { id: 'stall', reputation: 0, bonus: 0 },
  { id: 'shop', reputation: 25, bonus: 0.15 },
  { id: 'online', reputation: 80, bonus: 0.3 },
  { id: 'gallery', reputation: 200, bonus: 0.5 },
] as const;
export type VenueId = (typeof VENUES)[number]['id'];

export const FIRST_DEMAND: Demand = { shape: 'bowl', glaze: 'cobalt', until: 6 };
const DEMAND_DAYS = 5;
/** Days until customers have forgotten a sale. */
const MEMORY = 6;
export const WANTED = 0.2;
const REPEAT = 0.12;
const MOST_REPEAT = 0.48;

/** The glaze that people would name the piece after. */
export const mainGlaze = ({ dips, strokes }: Pick<Piece, 'dips' | 'strokes'>): GlazeId | null =>
  dips[0]?.glaze ?? strokes[0]?.glaze ?? null;
export const designOf = (piece: Piece) => `${nameShape(piece.clay)}:${mainGlaze(piece) ?? 'bare'}`;

/** How much a design loses because it was sold a lot lately, as a share of its size price. */
export const repeatLoss = (piece: Piece, { sales, day }: Market) =>
  Math.min(sales.filter((sale) => sale.design === designOf(piece) && sale.day > day - MEMORY).length * REPEAT, MOST_REPEAT);

export const rememberSale = (piece: Piece, { sales, day }: Market): Sale[] => [
  ...sales.filter((sale) => sale.day > day - MEMORY),
  { design: designOf(piece), day },
];

const SHAPES: ShapeName[] = ['plate', 'bowl', 'cup', 'pot', 'vase', 'bottle'];

/** Something else than before, among the glazes that the player has. */
export function nextDemand(before: Demand, day: number, glazes: readonly GlazeId[], random: () => number): Demand {
  const pick = <T,>(options: readonly T[], not: T) => {
    const others = options.filter((option) => option !== not);
    return others[Math.min(Math.floor(random() * others.length), others.length - 1)]!;
  };
  return { shape: pick(SHAPES, before.shape), glaze: pick(glazes, before.glaze), until: day + DEMAND_DAYS };
}

/** What a sale does for the reputation. `quality` is the price compared to that of a plain piece of the same size. */
export const fameOf = (quality: number) => (quality >= 1.3 ? 3 : quality >= 1 ? 2 : quality >= 0.7 ? 1 : quality >= 0.4 ? 0 : -2);
/** Copies never make a potter famous. */
export const COPY_FAME = 1;
export const venueFor = (reputation: number) => VENUES.findLastIndex((venue) => reputation >= venue.reputation);
