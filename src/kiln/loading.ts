import { heightOf } from '../clay/clay';
import { widestOf } from '../clay/sides';
import type { Kiln, KilnId, Piece, Place, Program } from '../types';

export interface KilnSize {
  /** The inside, in centimetres. The elements run around the wall. */
  radius: number;
  height: number;
}
export const KILNS: Record<KilnId, KilnSize> = {
  shared: { radius: 26, height: 60 },
  smallKiln: { radius: 23, height: 46 },
  largeKiln: { radius: 32, height: 76 },
};
export const sizeOf = ({ id }: Pick<Kiln, 'id'>) => KILNS[id];
export const SHELF_THICKNESS = 1.5;
/** Room for a piece to grow in the heat below the next shelf, and below the lid. */
const HEADROOM = 1.5;
const LID_ROOM = 2.5;
export const SHORTEST_POSTS = 6;
/** Closest that a piece can stand to the wall. The coils must not be touched. */
const WALL_ROOM = 0.6;
/** Pieces never overlap, but they can stand as close as this. */
const TOUCHING = 0.05;

/** Three posts carry each shelf. They always stand right above each other, or the shelves would break. */
/** Distance from the posts to the wall. */
const POST_TO_WALL = 3;
export const POST_RADIUS = 1.5;
const POST_ANGLES = [Math.PI / 6, (Math.PI * 5) / 6, (Math.PI * 3) / 2];
/** Where the posts stand, from the middle of the shelf. */
export function postsOf(kiln: Kiln) {
  const distance = sizeOf(kiln).radius - POST_TO_WALL;
  return POST_ANGLES.map((angle) => ({ x: Math.cos(angle) * distance, z: Math.sin(angle) * distance }));
}

export type Loaded = Piece & { place: Place };
export const isLoaded = (piece: Piece): piece is Loaded => piece.place !== null;
export const inKiln = (pieces: Piece[], { id }: Pick<Kiln, 'id'>) => pieces.filter(isLoaded).filter(({ place }) => place.kiln === id);
export const onLevel = (pieces: Piece[], kiln: Pick<Kiln, 'id'>, level: number) => inKiln(pieces, kiln).filter(({ place }) => place.level === level);

/** The firing that a piece needs next. */
export const programFor = ({ stage }: Piece): Program => (stage === 'raw' ? 'bisque' : 'glaze');
export const widestRadius = widestOf;
export const levelCount = ({ posts }: Kiln) => posts.length + 1;
/** Height of a level above the floor of the kiln. */
export const levelBottom = ({ posts }: Kiln, level: number) =>
  posts.slice(0, level).reduce((total, height) => total + height + SHELF_THICKNESS, 0);

const tallest = (pieces: Piece[], kiln: Kiln, level: number) => Math.max(0, ...onLevel(pieces, kiln, level).map(({ clay }) => heightOf(clay)));
/** The shortest posts that the pieces on a level allow, in whole centimetres. */
export const shortestPosts = (pieces: Piece[], kiln: Kiln, level: number) =>
  Math.max(SHORTEST_POSTS, Math.ceil(tallest(pieces, kiln, level) + HEADROOM));

/** Room that is left between the highest piece, or an empty top shelf, and the lid. */
export function spareHeight(kiln: Kiln, pieces: Piece[]): number {
  const top = kiln.posts.length;
  return sizeOf(kiln).height - LID_ROOM - levelBottom(kiln, top) - (top === 0 ? 0 : Math.max(tallest(pieces, kiln, top), SHORTEST_POSTS - LID_ROOM));
}

/** Raises posts that are too short. Returns null if the lid would not close. */
export function fitPosts(kiln: Kiln, pieces: Piece[]): Kiln | null {
  const fitted = { ...kiln, posts: kiln.posts.map((height, level) => Math.max(height, shortestPosts(pieces, kiln, level))) };
  return levelBottom(fitted, fitted.posts.length) + tallest(pieces, kiln, fitted.posts.length) + LID_ROOM <= sizeOf(kiln).height ? fitted : null;
}

interface Circle {
  x: number;
  z: number;
  radius: number;
}

function obstacles(kiln: Kiln, pieces: Piece[], level: number, except: number): Circle[] {
  const others = onLevel(pieces, kiln, level).filter(({ id }) => id !== except);
  return [
    ...others.map(({ clay, place }) => ({ x: place.x, z: place.z, radius: widestRadius(clay) })),
    ...(level < kiln.posts.length ? postsOf(kiln).map((post) => ({ ...post, radius: POST_RADIUS })) : []),
  ];
}

const gapTo = (x: number, z: number, radius: number, other: Circle) => Math.hypot(x - other.x, z - other.z) - radius - other.radius;
export const wallGap = (kiln: Pick<Kiln, 'id'>, x: number, z: number, radius: number) => sizeOf(kiln).radius - Math.hypot(x, z) - radius;

const isFree = (kiln: Kiln, x: number, z: number, radius: number, around: Circle[], room: number, wall: number) =>
  wallGap(kiln, x, z, radius) >= wall - 1e-6 && around.every((other) => gapTo(x, z, radius, other) >= room - 1e-6);

/** Distance from the wall where the elements no longer scorch glaze. */
export const SAFE_WALL = 3;
/** Glazed pieces closer than this melt together. */
export const SAFE_GAP = 0.5;

/** A free place for a piece, as good as possible. Tries the middle first and then goes outwards. */
export function findPlace(kiln: Kiln, pieces: Piece[], piece: Piece, level: number): Place | null {
  const radius = widestRadius(piece.clay);
  const around = obstacles(kiln, pieces, level, piece.id);
  for (const [room, wall] of [[SAFE_GAP + 0.3, SAFE_WALL], [SAFE_GAP + 0.1, WALL_ROOM], [TOUCHING, WALL_ROOM]] as const) {
    for (let distance = 0; distance <= sizeOf(kiln).radius - radius - wall; distance += 0.5) {
      for (let step = 0; step < 48; step++) {
        const angle = (step * Math.PI) / 24;
        const [x, z] = [Math.cos(angle) * distance, Math.sin(angle) * distance];
        if (isFree(kiln, x, z, radius, around, room, wall)) return { kiln: kiln.id, level, x, z };
        if (distance === 0) break;
      }
    }
  }
  return null;
}

/** Slides a piece as close as possible to where the finger wants it. Returns null if there is no room there. */
export function slideTo(kiln: Kiln, pieces: Piece[], piece: Loaded, x: number, z: number): Place | null {
  const radius = widestRadius(piece.clay);
  const { level } = piece.place;
  const around = obstacles(kiln, pieces, level, piece.id);
  for (let pass = 0; pass < 24; pass++) {
    const distance = Math.hypot(x, z);
    const farthest = Math.max(sizeOf(kiln).radius - WALL_ROOM - radius, 0);
    if (distance > farthest) [x, z] = [(x / distance) * farthest, (z / distance) * farthest];
    for (const other of around) {
      const gap = gapTo(x, z, radius, other);
      if (gap >= TOUCHING) continue;
      const [dx, dz] = [x - other.x, z - other.z];
      const apart = Math.hypot(dx, dz) || 1;
      x += ((dx || 0.01) / apart) * (TOUCHING - gap);
      z += (dz / apart) * (TOUCHING - gap);
    }
    if (isFree(kiln, x, z, radius, around, TOUCHING, WALL_ROOM)) return { kiln: kiln.id, level, x, z };
  }
  return null;
}

/** Puts a shelf on posts above the top level, and moves pieces out of the way of the posts. */
export function addShelf(kiln: Kiln, pieces: Piece[]): { kiln: Kiln; pieces: Piece[] } | null {
  const level = kiln.posts.length;
  const next = { ...kiln, posts: [...kiln.posts, shortestPosts(pieces, kiln, level)] };
  if (spareHeight(next, pieces) < 0) return null;
  let moved = pieces;
  for (const piece of onLevel(pieces, kiln, level)) {
    const { x, z } = piece.place;
    const radius = widestRadius(piece.clay);
    if (isFree(kiln, x, z, radius, obstacles(next, moved, level, piece.id), TOUCHING, WALL_ROOM)) continue;
    const place = slideTo(next, moved, piece, x, z) ?? findPlace(next, moved, piece, level);
    if (!place) return null;
    moved = moved.map((other) => (other.id === piece.id ? { ...piece, place } : other));
  }
  return { kiln: next, pieces: moved };
}
