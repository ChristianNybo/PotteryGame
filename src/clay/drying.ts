import type { Clay, DryingMethod, Piece } from '../types';
import { thicknessAt } from './clay';
import { measure } from './measure';

/** Share of the water that leaves a normal wall in one night. */
const RATE: Record<DryingMethod, number> = { covered: 0.25, shelf: 0.5, warm: 1 };
/** How hard each method pulls at a wall that dries unevenly. */
const PULL: Record<DryingMethod, number> = { covered: 0.2, shelf: 1, warm: 2.3 };
/** Walls up to this thickness, in centimetres, dry at the full rate. */
const NORMAL_WALL = 0.9;
/** Pull that every wall can take. */
const SAFE_PULL = 0.24;
/** Above this much water the clay can still be shaped. */
export const SOFT_ABOVE = 0.6;

export const isSoft = ({ stage, moisture, damage }: Piece) => stage === 'raw' && moisture > SOFT_ABOVE && !damage;

export const dryingRate = (clay: Clay, method: DryingMethod) =>
  RATE[method] * Math.max(0.5, Math.min(1, NORMAL_WALL / measure(clay).average));

export const nightsLeft = ({ clay, moisture }: Piece, method: DryingMethod) =>
  Math.ceil(moisture / dryingRate(clay, method) - 1e-6);

/** Thin parts shrink before thick ones, so fast drying and uneven walls are only dangerous together. */
export const crackChance = (clay: Clay, method: DryingMethod) =>
  Math.min(Math.max((measure(clay).spread * PULL[method] - SAFE_PULL) / 0.5, 0), 0.95);

export type Risk = 'safe' | 'risky' | 'likely';

/** The risk over all the nights that are left. */
export function crackRisk(piece: Piece, method: DryingMethod): Risk {
  const chance = 1 - (1 - crackChance(piece.clay, method)) ** nightsLeft(piece, method);
  return chance === 0 ? 'safe' : chance < 0.5 ? 'risky' : 'likely';
}

/** The ring where the thickness changes most, which is where a crack ends. */
export function weakestRing(clay: Clay): number {
  let ring = 0;
  let steepest = 0;
  for (let i = 3; i < clay.radius.length - 3; i++) {
    const change = Math.abs(thicknessAt(clay, i + 3) - thicknessAt(clay, i - 3));
    if (change > steepest) [ring, steepest] = [i, change];
  }
  return ring;
}
