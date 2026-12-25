import type { Clay, ClaySize } from '../types';

export const RINGS = 56;
export const MAX_HEIGHT = 36;
export const MAX_RADIUS = 16;
/** The narrowest opening, wide enough for a finger. */
export const MIN_INNER = 0.7;
const MIN_FLOOR = 0.4;
const FLOOR_SHARE = 0.16;

/** Clay in each lump, in cubic centimetres. */
export const LUMPS: Record<ClaySize, number> = { small: 200, medium: 450, large: 900 };

/** A lump that is centred and opened: a low, thick ring that is ready to be pulled up. */
export function createClay(size: ClaySize): Clay {
  const total = LUMPS[size];
  const scale = Math.cbrt(total / LUMPS.medium);
  const outer = 6 * scale;
  const inner = 3.6 * scale;
  const wall = total * (1 - FLOOR_SHARE);
  const height = wall / (Math.PI * (outer ** 2 - inner ** 2));
  const fill = (value: number) => Array.from({ length: RINGS }, () => value);
  return { radius: fill(outer), height: fill(height / RINGS), volume: fill(wall / RINGS), floor: total * FLOOR_SHARE };
}

export const copyClay = ({ radius, height, volume, floor, sides }: Clay): Clay => ({
  radius: [...radius],
  height: [...height],
  volume: [...volume],
  floor,
  ...(sides && { sides: { out: [...sides.out], share: [...sides.share] } }),
});

export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
/** All the clay in a pot, in cubic centimetres. */
export const volumeOf = (clay: Clay) => sum(clay.volume) + clay.floor;
export const heightOf = (clay: Clay) => sum(clay.height);

/** Inner radius of a ring. Follows from the clay in it. */
export const innerRadius = ({ radius, height, volume }: Clay, i: number) =>
  Math.sqrt(Math.max(0, radius[i]! ** 2 - volume[i]! / (Math.PI * height[i]!)));

export const thicknessAt = (clay: Clay, i: number) => clay.radius[i]! - innerRadius(clay, i);

export function floorThickness(clay: Clay): number {
  const thickness = clay.floor / (Math.PI * Math.max(innerRadius(clay, 0), MIN_INNER) ** 2);
  return Math.min(thickness, heightOf(clay) * 0.5);
}

/** Height of the middle of each ring above the wheel. */
export function ringMiddles({ height }: Clay): number[] {
  let below = 0;
  return height.map((h) => {
    below += h;
    return below - h / 2;
  });
}

/** Keeps every ring open in the middle and within reach. */
export function keepWithinLimits({ radius, height, volume, floor }: Clay) {
  for (let i = 0; i < radius.length; i++) {
    const wall = volume[i]! / Math.PI;
    height[i] = Math.max(height[i]!, wall / (MAX_RADIUS ** 2 - MIN_INNER ** 2));
    const narrowest = Math.sqrt(wall / height[i]! + MIN_INNER ** 2);
    radius[i] = Math.min(Math.max(radius[i]!, narrowest), MAX_RADIUS);
  }
  // The floor tears if the foot is spread out too far.
  const widestInner = floor / (Math.PI * MIN_FLOOR);
  radius[0] = Math.min(radius[0]!, Math.sqrt(widestInner + volume[0]! / (Math.PI * height[0]!)));
}

/** How much of the pot a finger moves. Large pots need a wider touch. */
export const reachOf = (clay: Clay) => 0.9 + heightOf(clay) * 0.09;

function touch(clay: Clay, at: number, reach: number): number[] {
  return ringMiddles(clay).map((y) => Math.exp(-((y - at) ** 2) / (2 * reach ** 2)));
}

/** Height gained for each centimetre that the finger pulls upwards. */
const PULL = 0.32;

/**
 * Moves the wall around the height `at`. `out` widens the pot, or narrows it if negative, and `up`
 * pulls the wall higher, or presses it down.
 */
export function shape(clay: Clay, at: number, out: number, up: number) {
  const { radius, height, volume } = clay;
  const reach = reachOf(clay);
  const weights = touch(clay, at, reach);
  const middles = ringMiddles(clay);
  const total = heightOf(clay);

  if (up !== 0) {
    // Thick places give way first when pulling, and thin places thicken first when pressing.
    const thickness = radius.map((_, i) => thicknessAt(clay, i));
    const usual = sum(thickness.map((t, i) => t * weights[i]!)) / Math.max(sum(weights), 1e-9);
    const give = weights.map((w, i) => w * height[i]! * (up > 0 ? thickness[i]! / usual : usual / thickness[i]!) ** 2);
    // Counts the touch as if the wall went on past the rim and the foot, so the ends are not stretched too much.
    const all = reach * Math.sqrt(2 * Math.PI);
    const growth = Math.min(up * PULL, MAX_HEIGHT - total);
    if (usual > 0) {
      for (let i = 0; i < height.length; i++) {
        const next = height[i]! + (growth * give[i]!) / all;
        // Pressing down stops when the opening is full of clay.
        const lowest = volume[i]! / (Math.PI * (radius[i]! ** 2 - MIN_INNER ** 2));
        height[i] = Math.max(next, height[i]! * 0.8, Math.min(lowest, height[i]!));
      }
    }
  }

  if (out !== 0) {
    for (let i = 0; i < radius.length; i++) {
      // The foot sticks to the wheel.
      const grip = 0.35 + 0.65 * Math.min(middles[i]! / 2, 1);
      radius[i] = radius[i]! + out * weights[i]! * grip;
    }
  }
  keepWithinLimits(clay);
}

/** Evens out bumps and moves clay from thick places to thin ones. `strength` is from 0 to 1. */
export function smooth(clay: Clay, at: number, strength: number) {
  const { radius, volume } = clay;
  const weights = touch(clay, at, reachOf(clay) * 1.3);
  const last = radius.length - 1;
  for (let pass = 0; pass < 6; pass++) {
    const before = [...radius];
    for (let i = 1; i < last; i++) {
      const middle = (before[i - 1]! + before[i + 1]!) / 2;
      radius[i] = before[i]! + (middle - before[i]!) * 0.5 * strength * weights[i]!;
    }
    const thickness = radius.map((_, i) => thicknessAt(clay, i));
    for (let i = 0; i < last; i++) {
      const perCentimetre = Math.min(volume[i]! / thickness[i]!, volume[i + 1]! / thickness[i + 1]!);
      const moved = (thickness[i]! - thickness[i + 1]!) * perCentimetre * 0.22 * strength * weights[i]!;
      volume[i] = volume[i]! - moved;
      volume[i + 1] = volume[i + 1]! + moved;
    }
  }
  keepWithinLimits(clay);
}
