import type { Clay, ShapeName } from '../types';
import { heightOf, thicknessAt } from './clay';
import { isHandBuilt, wallsOf, widestOf } from './sides';

export type Evenness = 'even' | 'fair' | 'uneven';

export interface Measures {
  height: number;
  width: number;
  thinnest: number;
  average: number;
  evenness: Evenness;
  /** How much the thickness varies. 0 is the same everywhere. */
  spread: number;
}

/** Thickness of the wall ring by ring, in one direction for round pots and in many for the others. */
function thicknessOf(clay: Clay): { thickness: number[]; columns: number } {
  if (!isHandBuilt(clay)) return { thickness: clay.radius.map((_, i) => thicknessAt(clay, i)), columns: 1 };
  const { outer, inner, columns } = wallsOf(clay);
  return { thickness: Array.from(outer, (radius, i) => radius - inner[i]!), columns };
}

export function measure(clay: Clay): Measures {
  const height = heightOf(clay);
  const { thickness, columns } = thicknessOf(clay);
  const weighted = (value: (wall: number) => number) =>
    thickness.reduce((total, wall, i) => total + clay.height[Math.floor(i / columns)]! * value(wall), 0) / (height * columns);
  const average = weighted((wall) => wall);
  const spread = Math.sqrt(weighted((wall) => (wall - average) ** 2)) / average;
  return {
    height,
    width: 2 * widestOf(clay),
    thinnest: Math.min(...thickness),
    average,
    spread,
    evenness: spread < 0.15 ? 'even' : spread < 0.3 ? 'fair' : 'uneven',
  };
}

/** What a customer would call it. */
export function nameShape(clay: Clay): ShapeName {
  const { height, width } = measure(clay);
  const rim = 2 * clay.radius.at(-1)!;
  const ratio = height / width;
  if (ratio < 0.3) return 'plate';
  if (ratio < 0.75) return rim > width * 0.8 ? 'bowl' : 'pot';
  if (rim < width * 0.5 && ratio > 1.2) return 'bottle';
  if (height < 14) return ratio < 1.5 ? 'cup' : 'vase';
  return ratio < 1.1 ? 'pot' : 'vase';
}
