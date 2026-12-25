import { BufferGeometry, Float32BufferAttribute } from 'three';
import { heightOf, RINGS, ringMiddles } from '../clay/clay';
import { isHandBuilt, wallsOf, widestOf } from '../clay/sides';
import type { Clay } from '../types';

const SIDES = 64;
/** Plaster around and below the pot, in centimetres. */
export const PLASTER_WALL = 2.6;
export const PLASTER_BASE = 2;
const BEVEL = 0.5;

export const blockRadius = (clay: Clay) => widestOf(clay) + PLASTER_WALL;

/** Radius of the hollow, ring by ring and then side by side. */
function hollowOf(clay: Clay): (ring: number, side: number) => number {
  if (!isHandBuilt(clay)) return (ring) => clay.radius[ring]!;
  const { outer } = wallsOf(clay, SIDES);
  return (ring, side) => outer[ring * SIDES + side]!;
}

/** A block of plaster with the shape of the pot in it. `half` is 1 or -1 for the half on that side, or 0 for a whole block. */
export function createMouldGeometry(clay: Clay, half: 0 | 1 | -1): BufferGeometry {
  const hollow = hollowOf(clay);
  const block = blockRadius(clay);
  const top = heightOf(clay);
  const middles = ringMiddles(clay);
  const positions: number[] = [];
  const index: number[] = [];
  const [first, count] = half === 0 ? [0, SIDES] : [half === 1 ? -SIDES / 4 : SIDES / 4, SIDES / 2];

  /** A strip around the block between lines that are joined smoothly. Separate strips meet in a sharp edge. */
  const strip = (lines: ((side: number) => [radius: number, y: number])[]) => {
    const start = positions.length / 3;
    const columns = half === 0 ? count : count + 1;
    for (const line of lines) {
      for (let step = 0; step < columns; step++) {
        const side = (first + step + SIDES) % SIDES;
        const angle = (side / SIDES) * Math.PI * 2;
        const [radius, y] = line(side);
        positions.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      }
    }
    for (let row = 0; row < lines.length - 1; row++) {
      for (let step = 0; step < count; step++) {
        const a = start + row * columns + step;
        const b = start + row * columns + ((step + 1) % columns);
        index.push(a, a + columns, b, b, a + columns, b + columns);
      }
    }
  };
  strip([() => [block, -PLASTER_BASE], () => [block, top - BEVEL]]);
  strip([() => [block, top - BEVEL], () => [block - BEVEL, top]]);
  strip([() => [block - BEVEL, top], (side) => [hollow(RINGS - 1, side), top]]);
  strip([
    (side) => [hollow(RINGS - 1, side), top],
    ...Array.from({ length: RINGS }, (_, i) => (side: number): [number, number] => [hollow(RINGS - 1 - i, side), middles[RINGS - 1 - i]!]),
    (side) => [hollow(0, side), 0],
  ]);
  strip([(side) => [hollow(0, side), 0], () => [0, 0]]);

  if (half !== 0) {
    // The flat faces where the halves meet, from the hollow to the outside.
    for (const side of [SIDES / 4, (SIDES * 3) / 4]) {
      const sign = side === SIDES / 4 ? 1 : -1;
      const start = positions.length / 3;
      const rows: [number, number, number][] = [
        [0, block, -PLASTER_BASE],
        [0, block, 0],
        [hollow(0, side), block, 0],
        ...middles.map((y, ring): [number, number, number] => [hollow(ring, side), block, y]),
        [hollow(RINGS - 1, side), block - BEVEL, top],
      ];
      for (const [inside, outside, y] of rows) positions.push(0, y, inside * sign, 0, y, outside * sign);
      for (let row = 0; row < rows.length - 1; row++) {
        const a = start + row * 2;
        const quad = [a, a + 1, a + 2, a + 1, a + 3, a + 2];
        index.push(...(half * sign === 1 ? quad : quad.reverse()));
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The surface of the slip, as wide as the hollow at this height. `share` is from 0 to 1. */
export function createSlipGeometry(): BufferGeometry {
  const geometry = new BufferGeometry();
  const positions = new Float32Array((SIDES + 1) * 3);
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setIndex(Array.from({ length: SIDES }, (_, side) => [0, 1 + ((side + 1) % SIDES), 1 + side]).flat());
  return geometry;
}

export function updateSlipGeometry(geometry: BufferGeometry, clay: Clay, share: number) {
  const hollow = hollowOf(clay);
  const y = heightOf(clay) * share;
  const above = ringMiddles(clay).findIndex((middle) => middle >= y);
  const ring = above < 0 ? RINGS - 1 : above;
  const position = geometry.getAttribute('position');
  position.setXYZ(0, 0, y, 0);
  for (let side = 0; side < SIDES; side++) {
    const angle = (side / SIDES) * Math.PI * 2;
    position.setXYZ(side + 1, Math.cos(angle) * hollow(ring, side), y, Math.sin(angle) * hollow(ring, side));
  }
  position.needsUpdate = true;
}
