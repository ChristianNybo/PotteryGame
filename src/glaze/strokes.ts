import { heightOf, ringMiddles } from '../clay/clay';
import { outerAt } from '../clay/sides';
import type { Clay, Stroke } from '../types';

/** Half the width of each brush, in centimetres. */
export const BRUSHES = { fine: 0.3, broad: 1.1 };
export type BrushSize = keyof typeof BRUSHES;
/** Numbers in all strokes of one pot together. Keeps saves small. */
export const MOST_NUMBERS = 3000;
/** The brush never reaches the foot, so painted glaze cannot stick to the kiln shelf. */
const LOWEST = 0.4;

export const lowestFor = (size: number) => LOWEST + size;
export const numbersIn = (strokes: Stroke[]) => strokes.reduce((total, { points }) => total + points.length, 0);

/** Radius on the outside at a height. Hand-built pots differ from side to side. */
export function radiusAt(clay: Clay, height: number, angle = 0): number {
  const ring = ringMiddles(clay).findIndex((middle) => middle >= height);
  return outerAt(clay, ring < 0 ? clay.radius.length - 1 : ring, angle);
}

/** The short way around the pot from one direction to another. */
export const turnBetween = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const AROUND = 32;
const UP = 20;

/** Share of the outside that is painted, from 0 to 1. */
export function paintedShare(clay: Clay, strokes: Stroke[]): number {
  if (strokes.length === 0) return 0;
  const tall = heightOf(clay);
  const cells = new Uint8Array(AROUND * UP);
  const radii = Array.from({ length: UP }, (_, row) => radiusAt(clay, ((row + 0.5) / UP) * tall));
  for (const { points, size } of strokes) {
    let [last, lastHeight] = [points[0]!, points[1]!];
    for (let i = 0; i < points.length; i += 2) {
      const turn = turnBetween(last, points[i]!);
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(turn) / 0.15, Math.abs(points[i + 1]! - lastHeight) / 0.5)));
      for (let step = 1; step <= steps; step++) {
        const angle = last + (turn * step) / steps;
        const height = lastHeight + ((points[i + 1]! - lastHeight) * step) / steps;
        for (let row = 0; row < UP; row++) {
          const up = ((row + 0.5) / UP) * tall - height;
          if (Math.abs(up) > Math.max(size, tall / UP / 2)) continue;
          const reach = Math.max(size / radii[row]!, Math.PI / AROUND);
          for (let column = 0; column < AROUND; column++) {
            if (Math.abs(turnBetween(angle, ((column + 0.5) / AROUND) * Math.PI * 2)) <= reach) cells[row * AROUND + column] = 1;
          }
        }
      }
      [last, lastHeight] = [points[i]!, points[i + 1]!];
    }
  }
  return cells.reduce((total, cell) => total + cell, 0) / cells.length;
}
