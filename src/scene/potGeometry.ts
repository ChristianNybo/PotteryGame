import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage } from 'three';
import { floorThickness, heightOf, innerRadius, RINGS, ringMiddles } from '../clay/clay';
import { measure } from '../clay/measure';
import { isHandBuilt, wallsOf } from '../clay/sides';
import type { Clay } from '../types';

const RIM = 6;
/** Foot, outer wall, rim, inner wall, and the edge and middle of the floor. */
const POINTS = 1 + RINGS + RIM + RINGS + 2;
const SEGMENTS = 72;

/** The line up the outside, over the rim and down the inside. Round pots have the same one in every direction. */
export interface Outline {
  radius: Float32Array;
  y: Float32Array;
  /** Position in the clay itself, so that the texture stretches with it. Above 1 on the inside. */
  v: Float32Array;
}

const emptyOutline = (): Outline => ({ radius: new Float32Array(POINTS), y: new Float32Array(POINTS), v: new Float32Array(POINTS) });

/** Draws an outline from the radius outside and inside each ring. */
function drawOutline({ radius, y, v }: Outline, middles: number[], top: number, floor: number, outerOf: (ring: number) => number, innerOf: (ring: number) => number) {
  let point = 0;
  const add = (r: number, height: number, texture: number) => {
    radius[point] = r;
    y[point] = height;
    v[point] = texture;
    point++;
  };
  const last = RINGS - 1;
  add(outerOf(0), 0, 0);
  for (let i = 0; i < RINGS; i++) add(outerOf(i), middles[i]!, (i + 0.5) / RINGS);

  const [outer, inner] = [outerOf(last), innerOf(last)];
  const half = (outer - inner) / 2;
  for (let i = 0; i < RIM; i++) {
    const angle = (Math.PI * (i + 0.5)) / RIM;
    add((outer + inner) / 2 + Math.cos(angle) * half, top + Math.sin(angle) * Math.min(half, 0.5) * 0.7, 1);
  }

  const firstAbove = Math.max(middles.findIndex((middle) => middle > floor), 0);
  for (let i = last; i >= 0; i--) add(innerOf(Math.max(i, firstAbove)), Math.max(middles[i]!, floor), 2 - (i + 0.5) / RINGS);
  add(innerOf(firstAbove) * 0.9, floor, 2);
  add(0, floor, 2);
}

/** Outlines in every direction that is drawn. Round pots need only one. */
function outlinesOf(clay: Clay): Outline[] {
  const [middles, top, floor] = [ringMiddles(clay), heightOf(clay), floorThickness(clay)];
  if (!isHandBuilt(clay)) {
    const outline = emptyOutline();
    drawOutline(outline, middles, top, floor, (i) => clay.radius[i]!, (i) => innerRadius(clay, i));
    return [outline];
  }
  const { outer, inner } = wallsOf(clay, SEGMENTS);
  return Array.from({ length: SEGMENTS }, (_, side) => {
    const outline = emptyOutline();
    drawOutline(outline, middles, top, floor, (i) => outer[i * SEGMENTS + side]!, (i) => inner[i * SEGMENTS + side]!);
    return outline;
  });
}

const dynamic = (size: number, count: number) =>
  new BufferAttribute(new Float32Array(size * count), size).setUsage(DynamicDrawUsage);

export function createPotGeometry(): BufferGeometry {
  const geometry = new BufferGeometry();
  const count = POINTS * (SEGMENTS + 1);
  geometry.setAttribute('position', dynamic(3, count));
  geometry.setAttribute('normal', dynamic(3, count));
  geometry.setAttribute('uv', dynamic(2, count));
  geometry.setAttribute('color', dynamic(3, count));
  const index: number[] = [];
  for (let p = 0; p < POINTS - 1; p++) {
    for (let s = 0; s < SEGMENTS; s++) {
      const a = p * (SEGMENTS + 1) + s;
      const b = a + SEGMENTS + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  geometry.setIndex(index);
  return geometry;
}

/** Marks drawn on the clay while it is being shaped. */
export interface Marks {
  contact: { y: number; strength: number; angle?: number } | null;
  /** Height of the weakest place, and how weak it is from 0 to 1. */
  weak: { y: number; amount: number } | null;
  /** How far the pot has folded, from 0 to 1. A folded pot is no longer round. */
  fold: number;
  /** Colours the whole pot by thickness. */
  isMeasured?: boolean;
}

const near = (distance: number, width: number) => Math.exp(-(distance ** 2) / (2 * width ** 2));

/** Draws a pot into a geometry. `isCutaway` leaves out the half that faces the camera, for round pots only. */
export function updatePotGeometry(geometry: BufferGeometry, clay: Clay, isCutaway = false, marks?: Marks) {
  const outlines = outlinesOf(clay);
  const isRound = outlines.length === 1;
  const position = geometry.getAttribute('position') as BufferAttribute;
  const normal = geometry.getAttribute('normal') as BufferAttribute;
  const uv = geometry.getAttribute('uv') as BufferAttribute;
  const color = geometry.getAttribute('color') as BufferAttribute;
  const fold = marks?.fold ?? 0;
  const contact = marks?.contact;
  const top = heightOf(clay);
  const [from, span] = isCutaway && isRound ? [Math.PI, Math.PI] : [0, Math.PI * 2];
  const usual = marks?.isMeasured ? measure(clay).average : 0;

  for (let s = 0; s <= SEGMENTS; s++) {
    const { radius, y, v } = outlines[s % outlines.length]!;
    const [left, right] = [outlines[(s + outlines.length - 1) % outlines.length]!.radius, outlines[(s + 1) % outlines.length]!.radius];
    const angle = from + (span * s) / SEGMENTS;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const turned = contact?.angle === undefined ? 0 : Math.atan2(Math.sin(angle - contact.angle), Math.cos(angle - contact.angle));
    for (let p = 0; p < POINTS; p++) {
      const i = p * (SEGMENTS + 1) + s;
      const before = Math.max(p - 1, 0);
      const after = Math.min(p + 1, POINTS - 1);
      const [dr, dy] = [radius[after]! - radius[before]!, y[after]! - y[before]!];
      // How much the radius changes for each step sideways.
      const lean = isRound ? 0 : (right[p]! - left[p]!) / ((4 * Math.PI) / SEGMENTS) / Math.max(radius[p]!, 0.5);
      const length = Math.hypot(dr, dy, dy * lean);
      const [outward, upward, sideways] = length > 1e-5 ? [dy / length, -dr / length, (-dy * lean) / length] : [0, 1, 0];
      const wet = contact ? contact.strength * near(y[p]! - contact.y, 0.7) * near(turned * radius[p]!, 0.9) : 0;
      const weak = marks?.weak ? marks.weak.amount * near(y[p]! - marks.weak.y, 1.1) : 0;
      const shade = 1 - wet * 0.32;
      // One side sinks deeper than the other, and the wall buckles more towards the rim.
      const share = (fold * y[p]!) / top;
      const buckled = radius[p]! * (1 + share * (0.16 * Math.sin(angle * 3 + 1) + 0.1 * Math.sin(angle * 5)));
      const sunk = y[p]! * (1 - share * (0.42 + 0.3 * Math.sin(angle + 0.6) + 0.08 * Math.sin(angle * 4)));
      position.setXYZ(i, buckled * cos + share * 2.2, sunk, buckled * sin);
      normal.setXYZ(i, outward * cos - sideways * sin, upward, outward * sin + sideways * cos);
      uv.setXY(i, angle / (Math.PI * 2), v[p]!);
      if (usual > 0) {
        const { r, g, b } = thicknessColor(p >= POINTS - 2 ? 1 : wallAcross(radius, p) / usual);
        color.setXYZ(i, r * shade, g * shade, b * shade);
      } else color.setXYZ(i, shade + weak * 0.5, shade * (1 - weak * 0.45), shade * (1 - weak * 0.6));
    }
  }
  for (const attribute of [position, normal, uv, color]) attribute.needsUpdate = true;
  geometry.computeBoundingSphere();
}

/** Thickness of the wall at a point of the outline, or of the nearest wall for the rim. */
function wallAcross(radius: Float32Array, point: number): number {
  const mirrored = POINTS - 2 - point;
  const outside = Math.min(Math.max(Math.min(point, mirrored), 1), RINGS);
  return radius[outside]! - radius[POINTS - 2 - outside]!;
}

export const THICKNESS_COLORS = { thin: '#f0702a', even: '#f3e3c3', thick: '#3f7fc4' };
const [thin, even, thick] = [THICKNESS_COLORS.thin, THICKNESS_COLORS.even, THICKNESS_COLORS.thick].map((c) => new Color(c)) as [Color, Color, Color];
const mixed = new Color();

/** Orange where the wall is thinner than the rest of the pot, and blue where it is thicker. */
function thicknessColor(ratio: number): Color {
  const share = ratio < 1 ? (0.9 - ratio) / 0.4 : (ratio - 1.15) / 0.7;
  return mixed.copy(even).lerp(ratio < 1 ? thin : thick, Math.min(Math.max(share, 0), 1));
}

/** Points across the wall: two sides, each with a foot, the rings and a rim. */
const ROWS = RINGS + 4;

/** The flat surface where the pot is cut. */
export function createSectionGeometry(): BufferGeometry {
  const geometry = new BufferGeometry();
  const count = ROWS * 4 + 4;
  geometry.setAttribute('position', dynamic(3, count));
  geometry.setAttribute('color', dynamic(3, count));
  const index: number[] = [];
  for (const side of [0, 1]) {
    for (let row = 0; row < ROWS - 1; row++) {
      const a = (side * ROWS + row) * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const floor = ROWS * 4;
  index.push(floor, floor + 1, floor + 2, floor + 1, floor + 3, floor + 2);
  geometry.setIndex(index);
  return geometry;
}

export function updateSectionGeometry(geometry: BufferGeometry, clay: Clay) {
  const position = geometry.getAttribute('position') as BufferAttribute;
  const color = geometry.getAttribute('color') as BufferAttribute;
  const middles = ringMiddles(clay);
  const top = heightOf(clay);
  const inner = clay.radius.map((_, i) => innerRadius(clay, i));
  const walls = inner.map((r, i) => clay.radius[i]! - r);
  const usual = [...walls].sort((a, b) => a - b)[RINGS >> 1]!;

  const last = RINGS - 1;
  const rows: [outer: number, inner: number, y: number, ratio: number][] = [
    [clay.radius[0]!, inner[0]!, 0, walls[0]! / usual],
    ...middles.map((y, i): [number, number, number, number] => [clay.radius[i]!, inner[i]!, y, walls[i]! / usual]),
  ];
  const middle = (clay.radius[last]! + inner[last]!) / 2;
  const half = walls[last]! / 2;
  for (const angle of [0, 0.8, Math.PI / 2]) {
    const reach = Math.cos(angle) * half;
    rows.push([middle + reach, middle - reach, top + Math.sin(angle) * Math.min(half, 0.5) * 0.7, walls[last]! / usual]);
  }

  rows.forEach(([outside, inside, y, ratio], row) => {
    const { r, g, b } = thicknessColor(ratio);
    for (const side of [0, 1]) {
      const i = (side * ROWS + row) * 2;
      const sign = side === 0 ? 1 : -1;
      position.setXYZ(i, outside * sign, y, 0);
      position.setXYZ(i + 1, inside * sign, y, 0);
      color.setXYZ(i, r, g, b);
      color.setXYZ(i + 1, r, g, b);
    }
  });
  const floor = floorThickness(clay);
  [[-1, 0], [1, 0], [-1, floor], [1, floor]].forEach(([sign, y], corner) => {
    const i = ROWS * 4 + corner;
    position.setXYZ(i, sign! * inner[0]!, y!, -0.01);
    color.setXYZ(i, even.r, even.g, even.b);
  });
  position.needsUpdate = true;
  color.needsUpdate = true;
  geometry.computeBoundingSphere();
}
