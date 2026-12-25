import type { Clay } from '../types';
import { heightOf, thicknessAt } from './clay';

export type Evenness = 'even' | 'fair' | 'uneven';
export type ShapeName = 'plate' | 'bowl' | 'cup' | 'pot' | 'vase' | 'bottle';

export interface Measures {
  height: number;
  width: number;
  thinnest: number;
  average: number;
  evenness: Evenness;
  /** How much the thickness varies. 0 is the same everywhere. */
  spread: number;
}

export function measure(clay: Clay): Measures {
  const height = heightOf(clay);
  const thickness = clay.radius.map((_, i) => thicknessAt(clay, i));
  const weighted = (value: (i: number) => number) => clay.height.reduce((total, h, i) => total + h * value(i), 0) / height;
  const average = weighted((i) => thickness[i]!);
  const spread = Math.sqrt(weighted((i) => (thickness[i]! - average) ** 2)) / average;
  return {
    height,
    width: 2 * Math.max(...clay.radius),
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
