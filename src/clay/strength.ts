import type { Clay, Weakness } from '../types';
import { ringMiddles, thicknessAt } from './clay';
import { isHandBuilt, wallsOf } from './sides';

/** Walls get weak below the first thickness, and give way at the second. */
const WEAK_WALL = 0.44;
const THINNEST_WALL = 0.2;
/** How much load a wall can carry before it folds. */
const LOAD_LIMIT = 26;
/** Leaning this much, in width per height, is free. */
const SAFE_LEAN = 0.3;
const LEAN_SPAN = 2;

export interface Strain {
  /** 0 is solid, and 1 is about to collapse. */
  amount: number;
  /** Ring that is under most strain. */
  ring: number;
  cause: Weakness;
}

/** Radius and thickness ring by ring, in one direction for round pots and in many for the others. */
function sidesOf(clay: Clay): { radius: ArrayLike<number>; thickness: ArrayLike<number>; columns: number } {
  if (!isHandBuilt(clay)) return { radius: clay.radius, thickness: clay.radius.map((_, i) => thicknessAt(clay, i)), columns: 1 };
  const { outer, inner, columns } = wallsOf(clay);
  return { radius: outer, thickness: outer.map((radius, i) => radius - inner[i]!), columns };
}

export const WOBBLE_FROM = 0.5;

/** Finds the weakest place. Thin walls are weak, and so are leaning walls with much clay above them. */
export function strainOf(clay: Clay): Strain {
  const { radius, thickness, columns } = sidesOf(clay);
  const middles = ringMiddles(clay);
  const last = middles.length - 1;
  let worst: Strain = { amount: 0, ring: 0, cause: 'thin' };
  let above = 0;
  for (let i = last; i >= 0; i--) {
    const from = Math.max(i - LEAN_SPAN, 0);
    const to = Math.min(i + LEAN_SPAN, last);
    for (let side = 0; side < columns; side++) {
      const at = i * columns + side;
      const thin = (WEAK_WALL - thickness[at]!) / (WEAK_WALL - THINNEST_WALL);
      const slope = (radius[to * columns + side]! - radius[from * columns + side]!) / (middles[to]! - middles[from]!);
      // Leaning inwards is safer, because the ring supports itself like an arch.
      const lean = Math.max(0, (slope > 0 ? slope : -slope * 0.5) - SAFE_LEAN);
      const load = (above * (0.12 + lean)) / (2 * Math.PI * radius[at]! * thickness[at]! ** 2) / LOAD_LIMIT;
      const amount = Math.max(thin, load, 0);
      if (amount > worst.amount) worst = { amount, ring: i, cause: thin >= load || lean === 0 ? 'thin' : 'lean' };
    }
    above += clay.volume[i]!;
  }
  return worst;
}

/** The heap that is left when a pot folds. `random` makes every heap a little different. */
export function slumped(clay: Clay, random: () => number): Clay {
  const phase = random() * Math.PI * 2;
  const count = clay.radius.length;
  return {
    ...clay,
    height: clay.height.map((h, i) => h * (0.45 - 0.2 * (i / count))),
    radius: clay.radius.map((r, i) => Math.min(r * (1.1 + 0.18 * Math.sin((i / count) * 9 + phase)) + 0.8, 17)),
    volume: [...clay.volume],
  };
}

/** A pot on its way from one shape to another. Both must have the same clay. */
export function between(from: Clay, to: Clay, t: number): Clay {
  const mix = (a: number[], b: number[]) => a.map((value, i) => value + (b[i]! - value) * t);
  return { ...from, height: mix(from.height, to.height), radius: mix(from.radius, to.radius), volume: from.volume };
}
