import type { Clay, ClaySize, Sides } from '../types';
import { createClay, heightOf, innerRadius, keepWithinLimits, MAX_HEIGHT, MAX_RADIUS, MIN_INNER, reachOf, RINGS, ringMiddles, smooth } from './clay';

/** Places that are stored around and up a hand-built pot. The rest is drawn as smooth curves between them. */
export const LEVELS = 14;
export const AROUND = 32;
export const CELLS = LEVELS * AROUND;

/** Walls thinner than this do not give any more clay. */
const PINCHED_OUT = 0.4;
/** Share of the clay that a thick place gives up each second. */
const PINCH_RATE = 1.3;
/** How much a pinched wall widens, compared to how much it rises. */
const FLARE = 0.3;
/** Centimetres per second. */
const PUSH_RATE = 1.6;
/** The narrowest touch, in radians. Must be wider than the distance between two stored places. */
const NARROWEST = 0.26;

const ringOf = (level: number) => (level * (RINGS - 1)) / (LEVELS - 1);
const angleOf = (column: number) => (column / AROUND) * Math.PI * 2;
const nearestRing = (level: number) => Math.round(ringOf(level));

/** A ball that was opened with the thumbs. It is a little irregular from the start. */
export function createHandClay(size: ClaySize): Clay {
  const clay = createClay(size);
  clay.radius = clay.radius.map((radius, i) => radius * (0.86 + 0.16 * Math.sin((i / (RINGS - 1)) * 2.4)));
  const cells = Array.from({ length: CELLS }, (_, i) => [Math.floor(i / AROUND), angleOf(i % AROUND)] as const);
  clay.sides = {
    out: cells.map(([level, angle]) => 1 + 0.018 * Math.sin(angle * 2 + level * 0.3) + 0.01 * Math.sin(angle * 5 - level * 0.5)),
    share: cells.map(([level, angle]) => 1 + 0.06 * Math.sin(angle * 3 + level * 0.4)),
  };
  keepWithinLimits(clay);
  return clay;
}

/** Weights of the four places around a point, for a curve without corners. */
function curve(t: number): [number, number, number, number] {
  const [t2, t3] = [t * t, t * t * t];
  return [(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2];
}

/** Reads the stored places for every ring, in `columns` directions around the pot. */
function spread(grid: number[], columns: number): Float32Array {
  const rows = new Float32Array(LEVELS * columns);
  for (let column = 0; column < columns; column++) {
    const at = (column / columns) * AROUND;
    const first = Math.floor(at);
    const weights = curve(at - first);
    for (let level = 0; level < LEVELS; level++) {
      let value = 0;
      for (let k = 0; k < 4; k++) value += weights[k]! * grid[level * AROUND + ((first + k - 1 + AROUND) % AROUND)]!;
      rows[level * columns + column] = value;
    }
  }
  const field = new Float32Array(RINGS * columns);
  for (let ring = 0; ring < RINGS; ring++) {
    const at = (ring * (LEVELS - 1)) / (RINGS - 1);
    const first = Math.min(Math.floor(at), LEVELS - 2);
    const weights = curve(at - first);
    for (let column = 0; column < columns; column++) {
      let value = 0;
      for (let k = 0; k < 4; k++) value += weights[k]! * rows[Math.min(Math.max(first + k - 1, 0), LEVELS - 1) * columns + column]!;
      field[ring * columns + column] = value;
    }
  }
  return field;
}

export interface Walls {
  /** Radius on the outside and inside, ring by ring, with `columns` directions in each. */
  outer: Float32Array;
  inner: Float32Array;
  columns: number;
}

/** The walls of a hand-built pot in all directions. Each direction keeps its clay, just like the rings do. */
export function wallsOf(clay: Clay & { sides: Sides }, columns = AROUND): Walls {
  const outer = spread(clay.sides.out, columns);
  const inner = spread(clay.sides.share, columns);
  for (let ring = 0; ring < RINGS; ring++) {
    const area = clay.volume[ring]! / (Math.PI * clay.height[ring]!);
    for (let i = ring * columns; i < (ring + 1) * columns; i++) {
      const radius = outer[i]! * clay.radius[ring]!;
      outer[i] = radius;
      inner[i] = Math.sqrt(Math.max(radius ** 2 - area * Math.max(inner[i]!, 0.02), 0.04));
    }
  }
  return { outer, inner, columns };
}

export const isHandBuilt = (clay: Clay): clay is Clay & { sides: Sides } => clay.sides !== undefined;

/** Radius on the outside in one direction. */
export function outerAt(clay: Clay, ring: number, angle: number): number {
  const radius = clay.radius[ring]!;
  if (!isHandBuilt(clay)) return radius;
  const { out } = clay.sides;
  const around = (((angle / (Math.PI * 2)) % 1) + 1) * AROUND;
  const up = (ring * (LEVELS - 1)) / (RINGS - 1);
  const [column, level] = [Math.floor(around), Math.min(Math.floor(up), LEVELS - 2)];
  const side = (row: number) => {
    const from = out[row * AROUND + (column % AROUND)]!;
    return from + (out[row * AROUND + ((column + 1) % AROUND)]! - from) * (around - column);
  };
  return radius * (side(level) + (side(level + 1) - side(level)) * (up - level));
}

/** Farthest that any side reaches from the middle. */
export const widestOf = (clay: Clay) => (isHandBuilt(clay) ? wallsOf(clay).outer.reduce((a, b) => Math.max(a, b), 0) : Math.max(...clay.radius));

/** A place on the wall: direction in radians and height in centimetres. */
export interface Touch {
  angle: number;
  y: number;
}

/** How strongly a touch reaches every stored place, from 0 to 1. */
function reachAround(clay: Clay, { angle, y }: Touch, size: number): number[] {
  const middles = ringMiddles(clay);
  const reach = reachOf(clay) * size;
  const ring = middles.findIndex((middle) => middle >= y);
  const across = Math.max(reach / outerAt(clay, ring < 0 ? RINGS - 1 : ring, angle), NARROWEST);
  return Array.from({ length: CELLS }, (_, i) => {
    const up = (middles[nearestRing(Math.floor(i / AROUND))]! - y) / reach;
    const turn = Math.atan2(Math.sin(angleOf(i % AROUND) - angle), Math.cos(angleOf(i % AROUND) - angle)) / across;
    return Math.exp(-(up ** 2 + turn ** 2) / 2);
  });
}

/** Changes every ring by a factor that is known at the stored levels. */
function scaleRings(values: number[], factors: number[]) {
  for (let ring = 0; ring < RINGS; ring++) {
    const at = (ring * (LEVELS - 1)) / (RINGS - 1);
    const level = Math.min(Math.floor(at), LEVELS - 2);
    values[ring] = values[ring]! * (factors[level]! + (factors[level + 1]! - factors[level]!) * (at - level));
  }
}

/** Makes the average of each level 1 again, and returns what it was. */
function level(grid: number[]): number[] {
  return Array.from({ length: LEVELS }, (_, row) => {
    let mean = 0;
    for (let i = row * AROUND; i < (row + 1) * AROUND; i++) mean += grid[i]! / AROUND;
    for (let i = row * AROUND; i < (row + 1) * AROUND; i++) grid[i] = grid[i]! / mean;
    return mean;
  });
}

const wallAt = ({ outer, inner }: Walls, cell: number) => {
  const i = nearestRing(Math.floor(cell / AROUND)) * AROUND + (cell % AROUND);
  return outer[i]! - inner[i]!;
};

/** Squeezes the wall between two fingers. It gets thinner there, and the clay goes upwards and a little outwards. */
export function pinch(clay: Clay & { sides: Sides }, touch: Touch, seconds: number) {
  if (heightOf(clay) >= MAX_HEIGHT) return;
  const { share } = clay.sides;
  const walls = wallsOf(clay);
  reachAround(clay, touch, 1).forEach((weight, i) => {
    const give = Math.min(Math.max((wallAt(walls, i) - PINCHED_OUT) / 0.7, 0), 1);
    share[i] = share[i]! * (1 - Math.min(PINCH_RATE * seconds * weight * give, 0.5));
  });
  // The rings grow about as much as it takes to leave the other sides as thick as they were.
  const growth = level(share).map((left) => 1 / left - 1);
  scaleRings(clay.height, growth.map((more) => 1 + more));
  scaleRings(clay.radius, growth.map((more, row) => 1 + more * FLARE * (row / (LEVELS - 1))));
  keepWithinLimits(clay);
}

/** Moves one side of the wall outwards, or inwards if `direction` is -1. */
export function push(clay: Clay & { sides: Sides }, touch: Touch, direction: 1 | -1, seconds: number) {
  const { out, share } = clay.sides;
  const middles = ringMiddles(clay);
  const before = Array.from({ length: LEVELS }, (_, row) => clay.radius[nearestRing(row)]!);
  reachAround(clay, touch, 1.35).forEach((weight, i) => {
    const row = Math.floor(i / AROUND);
    const ring = nearestRing(row);
    const grip = 0.35 + 0.65 * Math.min(middles[ring]! / 2, 1);
    const area = (clay.volume[ring]! / (Math.PI * clay.height[ring]!)) * share[i]!;
    const radius = out[i]! * before[row]!;
    const moved = radius + direction * PUSH_RATE * seconds * weight * grip;
    // Leaves room inside, since a dent that comes near the middle would turn into a sharp fold. Never moves a side that already is too far in.
    const room = Math.max(MIN_INNER, innerRadius(clay, ring) * 0.5);
    const narrowest = Math.min(Math.sqrt(area + room ** 2), radius);
    out[i] = Math.min(Math.max(moved, narrowest), Math.max(MAX_RADIUS, radius)) / before[row]!;
  });
  scaleRings(clay.radius, level(out));
  keepWithinLimits(clay);
}

/** Evens out dents, and spreads the clay to thinner places beside the touch. */
export function smoothSide(clay: Clay & { sides: Sides }, touch: Touch, strength: number) {
  const { out, share } = clay.sides;
  const walls = wallsOf(clay);
  const [outBefore, wall] = [[...out], out.map((_, i) => wallAt(walls, i))];
  reachAround(clay, touch, 1.3).forEach((weight, i) => {
    const row = i - (i % AROUND);
    const [left, right] = [row + ((i + AROUND - 1) % AROUND), row + ((i + 1) % AROUND)];
    const [below, above] = [i >= AROUND ? i - AROUND : i, i + AROUND < CELLS ? i + AROUND : i];
    const usual = (values: number[]) => (values[left]! + values[right]! + values[below]! + values[above]!) / 4;
    const amount = 0.5 * strength * weight;
    out[i] = out[i]! + (usual(outBefore) - out[i]!) * amount;
    share[i] = share[i]! * (1 + (Math.min(usual(wall) / wall[i]!, 2) - 1) * amount);
  });
  level(share);
  scaleRings(clay.radius, level(out));
  smooth(clay, touch.y, strength * 0.3);
}
