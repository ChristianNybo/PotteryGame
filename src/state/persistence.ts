import { createClay, innerRadius, LUMPS, RINGS } from '../clay/clay';
import { START_CLAY, START_MONEY } from '../economy/prices';
import { MAX_DIPS } from '../glaze/layers';
import { fitPosts, findPlace, KILN, programFor, SHORTEST_POSTS, slideTo, spareHeight, type Loaded } from '../kiln/loading';
import { CLAY_SIZES, DRYING_METHODS, GLAZES, type Clay, type ClaySize, type Damage, type Dip, type Kiln, type Piece, type Place, type Scorch } from '../types';
import { canFire, EMPTY_KILN, newPiece, SHELF_SPACE, useGameStore } from './gameStore';

export const SAVE_KEY = 'pottery-game:save';
/** Keeps the last save that could not be read, so it can still be rescued. */
export const BACKUP_KEY = 'pottery-game:save-backup';
const SAVE_DELAY_MS = 300;

/** Version 1 had only the wheel and the shelf. Version 2 had no places in the kiln. */
export interface SaveState {
  schemaVersion: 3;
  day: number;
  money: number;
  clayStock: number;
  /** The pot on the wheel, or null for a fresh lump. */
  wheel: Clay | null;
  /** False when there was no clay for a new lump. */
  hasLump: boolean;
  claySize: ClaySize;
  shelf: Piece[];
  kiln: Kiln;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isSize = (value: unknown): value is number => typeof value === 'number' && value > 0 && value < 1000;
const isRings = (value: unknown): value is number[] =>
  Array.isArray(value) && value.length === RINGS && value.every(isSize);

function parseClay(value: unknown): Clay | null {
  if (!isRecord(value)) return null;
  const { radius, height, volume, floor } = value;
  if (!isRings(radius) || !isRings(height) || !isRings(volume) || !isSize(floor)) return null;
  const clay = { radius, height, volume, floor };
  // Every ring must have room for its clay.
  return radius.every((_, i) => innerRadius(clay, i) > 0) ? clay : null;
}

const isWithin = (value: unknown, low: number, high: number): value is number =>
  typeof value === 'number' && value >= low && value <= high;
const isCount = (value: unknown, low: number): value is number => Number.isSafeInteger(value) && (value as number) >= low;

function parseDip(value: unknown): Dip[] {
  if (!isRecord(value)) return [];
  const { depth, angle, seconds } = value;
  const glaze = GLAZES.find((id) => id === value.glaze);
  if (!glaze || !isWithin(depth, 0, 200) || !isWithin(angle, -1, 1) || !isWithin(seconds, 0, 1e6)) return [];
  return [{ glaze, depth, angle, seconds }];
}

function parseDamage(value: unknown): Damage | null {
  if (!isRecord(value)) return null;
  if (value.kind === 'stuck') return { kind: 'stuck' };
  if (value.kind === 'kissed' && isWithin(value.angle, -4, 4) && isWithin(value.height, 0, KILN.height)) {
    return { kind: 'kissed', angle: value.angle, height: value.height };
  }
  return value.kind === 'crack' && isCount(value.ring, 0) && value.ring < RINGS ? { kind: 'crack', ring: value.ring } : null;
}

function parseScorch(value: unknown): Scorch | null {
  if (!isRecord(value) || !isWithin(value.angle, -4, 4) || !isWithin(value.amount, 0, 1)) return null;
  return { angle: value.angle, amount: value.amount };
}

function parsePlace(value: unknown): Place | null {
  if (!isRecord(value) || !isCount(value.level, 0)) return null;
  const { level, x, z } = value;
  return isWithin(x, -KILN.radius, KILN.radius) && isWithin(z, -KILN.radius, KILN.radius) ? { level, x, z } : null;
}

function parseKiln(value: unknown): Kiln {
  if (!isRecord(value) || !Array.isArray(value.posts)) return EMPTY_KILN;
  const posts = value.posts.filter((height): height is number => isWithin(height, SHORTEST_POSTS, KILN.height));
  const kiln: Kiln = { program: value.program === 'glaze' ? 'glaze' : 'bisque', posts };
  return spareHeight(kiln, []) >= 0 ? kiln : { ...kiln, posts: [] };
}

/** Puts pieces back in the kiln one by one, and leaves out those that do not fit. */
function reload(kiln: Kiln, pieces: Piece[], places: (Place | null)[]): { kiln: Kiln; shelf: Piece[] } {
  let shelf = pieces;
  places.forEach((place, i) => {
    const piece = shelf[i]!;
    if (!place || place.level > kiln.posts.length || !canFire(piece) || programFor(piece) !== kiln.program) return;
    const standing: Loaded = { ...piece, place };
    const free = slideTo(kiln, shelf, standing, place.x, place.z) ?? findPlace(kiln, shelf, piece, place.level);
    if (!free) return;
    const next = shelf.map((other) => (other === piece ? { ...piece, place: free } : other));
    const fitted = fitPosts(kiln, next);
    if (fitted) [kiln, shelf] = [fitted, next];
  });
  return { kiln, shelf };
}

/** Anything missing or damaged, apart from the shape, falls back to a freshly thrown pot. */
function parsePiece(value: unknown, id: number): Piece | null {
  if (!isRecord(value)) return null;
  const clay = parseClay(value.clay);
  if (!clay) return null;
  const fresh = newPiece(id, clay);
  const stage = (['raw', 'bisque', 'finished'] as const).find((known) => known === value.stage) ?? fresh.stage;
  return {
    ...fresh,
    stage,
    moisture: stage !== 'raw' ? 0 : isWithin(value.moisture, 0, 1) ? value.moisture : fresh.moisture,
    drying: DRYING_METHODS.find((method) => method === value.drying) ?? fresh.drying,
    dips: stage !== 'raw' && Array.isArray(value.dips) ? value.dips.flatMap(parseDip).slice(0, MAX_DIPS) : [],
    isFootWiped: value.isFootWiped === true,
    heat: isWithin(value.heat, 0.5, 1.5) ? value.heat : fresh.heat,
    scorch: parseScorch(value.scorch),
    damage: parseDamage(value.damage),
  };
}

/** Returns null if the text is not a save this version understands. Skips single damaged pots. */
export function parseSave(text: string): SaveState | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(data) || ![1, 2, 3].includes(data.schemaVersion as number) || !Array.isArray(data.shelf)) return null;
  const pieces: Piece[] = [];
  const places: (Place | null)[] = [];
  for (const item of data.shelf) {
    const piece = parsePiece(item, pieces.length + 1);
    if (!piece || pieces.length >= SHELF_SPACE) continue;
    pieces.push(piece);
    places.push(parsePlace((item as Record<string, unknown>).place));
  }
  const claySize = CLAY_SIZES.find((size) => size === data.claySize) ?? 'medium';
  return {
    schemaVersion: 3,
    day: isCount(data.day, 1) ? data.day : 1,
    money: isCount(data.money, 0) ? data.money : START_MONEY,
    clayStock: isWithin(data.clayStock, 0, 1e9) ? data.clayStock : START_CLAY - LUMPS[claySize],
    wheel: parseClay(data.wheel),
    hasLump: data.hasLump !== false,
    claySize,
    ...reload(parseKiln(data.kiln), pieces, places),
  };
}

const rounded = (values: number[]) => values.map((value) => Math.round(value * 10000) / 10000);
const compact = ({ radius, height, volume, floor }: Clay): Clay => ({
  radius: rounded(radius),
  height: rounded(height),
  volume: rounded(volume),
  floor,
});

export function serializeGame(): string {
  const { day, money, clayStock, clay, claySize, isShaped, collapse, shelf, kiln } = useGameStore.getState();
  const save: SaveState = {
    schemaVersion: 3,
    day,
    money,
    clayStock,
    wheel: clay && isShaped && !collapse ? compact(clay) : null,
    hasLump: clay !== null,
    claySize,
    shelf: shelf.map((piece) => ({ ...piece, clay: compact(piece.clay) })),
    kiln,
  };
  return JSON.stringify(save);
}

/** Restores the last session. Returns false if there was nothing usable to restore. */
export function loadGame(storage: Storage): boolean {
  try {
    const text = storage.getItem(SAVE_KEY);
    if (text === null) return false;
    const save = parseSave(text);
    if (!save) {
      storage.setItem(BACKUP_KEY, text);
      return false;
    }
    const { schemaVersion: _version, wheel, hasLump, ...game } = save;
    useGameStore.setState({
      ...game,
      clay: wheel ?? (hasLump ? createClay(save.claySize) : null),
      isShaped: wheel !== null,
      collapse: null,
      warning: null,
    });
    return true;
  } catch {
    return false;
  }
}

export function saveGame(storage: Storage) {
  try {
    storage.setItem(SAVE_KEY, serializeGame());
  } catch {
    // Storage is full or blocked. The game still works, it just cannot be saved.
  }
}

/** Restores the game, then saves shortly after each change and at once when the app is left. */
export function startPersistence() {
  let storage: Storage;
  try {
    storage = window.localStorage;
  } catch {
    return;
  }
  loadGame(storage);

  let timer: number | undefined;
  const flush = () => {
    if (timer === undefined) return;
    window.clearTimeout(timer);
    timer = undefined;
    saveGame(storage);
  };
  const saved = ['clay', 'claySize', 'collapse', 'shelf', 'day', 'money', 'clayStock', 'kiln'] as const;
  useGameStore.subscribe((now, before) => {
    if (saved.every((key) => now[key] === before[key])) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(flush, SAVE_DELAY_MS);
  });
  // Phones often close an app without warning once it is hidden.
  document.addEventListener('visibilitychange', () => document.hidden && flush());
  window.addEventListener('pagehide', flush);
}
