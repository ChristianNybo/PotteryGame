import { CASTS_A_DAY, MOST_MOULDS, MOULD_LIFE } from '../clay/casting';
import { innerRadius, LUMPS, RINGS } from '../clay/clay';
import { CELLS } from '../clay/sides';
import { FIRST_DEMAND, VENUES, type Demand, type Sale } from '../economy/market';
import { START_CLAY, START_MONEY } from '../economy/prices';
import { shelfSpace } from '../economy/shop';
import { MAX_DIPS } from '../glaze/layers';
import { MOST_NUMBERS, numbersIn } from '../glaze/strokes';
import { fitPosts, findPlace, KILNS, programFor, SHORTEST_POSTS, sizeOf, slideTo, spareHeight, type Loaded } from '../kiln/loading';
import { CLAY_SIZES, DRYING_METHODS, GLAZES, ITEMS, KILN_IDS, TECHNIQUES, type Clay, type ClaySize, type Damage, type Dip, type ItemId, type Kiln, type KilnId, type Mould, type Piece, type Place, type Scorch, type ShapeName, type Sides, type Stroke, type Technique } from '../types';
import { canFire, emptyKiln, newLump, newPiece, useGameStore } from './gameStore';

export const SAVE_KEY = 'pottery-game:save';
/** Keeps the last save that could not be read, so it can still be rescued. */
export const BACKUP_KEY = 'pottery-game:save-backup';
const SAVE_DELAY_MS = 300;

/** Version 1 had only the wheel and the shelf. Version 2 had no places in the kiln. Version 3 had no shop. */
export interface SaveState {
  schemaVersion: 4;
  day: number;
  money: number;
  clayStock: number;
  /** The pot on the wheel, or null for a fresh lump. */
  wheel: Clay | null;
  /** False when there was no clay for a new lump. */
  hasLump: boolean;
  claySize: ClaySize;
  technique: Technique;
  shelf: Piece[];
  moulds: Mould[];
  kilns: Kiln[];
  kilnId: KilnId;
  owned: ItemId[];
  reputation: number;
  venue: number;
  demand: Demand;
  sales: Sale[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isSize = (value: unknown): value is number => typeof value === 'number' && value > 0 && value < 1000;
const isRings = (value: unknown): value is number[] =>
  Array.isArray(value) && value.length === RINGS && value.every(isSize);

const isSides = (value: unknown): value is number[] =>
  Array.isArray(value) && value.length === CELLS && value.every((number) => isWithin(number, 0.001, 30));

/** Undefined for round pots, and null if it is damaged. */
function parseSides(value: unknown): Sides | undefined | null {
  if (value === undefined) return undefined;
  return isRecord(value) && isSides(value.out) && isSides(value.share) ? { out: value.out, share: value.share } : null;
}

function parseClay(value: unknown): Clay | null {
  if (!isRecord(value)) return null;
  const { radius, height, volume, floor } = value;
  if (!isRings(radius) || !isRings(height) || !isRings(volume) || !isSize(floor)) return null;
  const sides = parseSides(value.sides);
  if (sides === null) return null;
  const clay: Clay = { radius, height, volume, floor, ...(sides && { sides }) };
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
  if (value.kind === 'kissed' && isWithin(value.angle, -4, 4) && isWithin(value.height, 0, 100)) {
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
  // Before version 4 there was only the shared kiln.
  const kiln = value.kiln === undefined ? 'shared' : KILN_IDS.find((id) => id === value.kiln);
  if (!kiln) return null;
  const { radius } = KILNS[kiln];
  return isWithin(x, -radius, radius) && isWithin(z, -radius, radius) ? { kiln, level, x, z } : null;
}

function parseKiln(value: unknown, id: KilnId): Kiln {
  const empty = emptyKiln(id);
  if (!isRecord(value) || !Array.isArray(value.posts)) return empty;
  const posts = value.posts.filter((height): height is number => isWithin(height, SHORTEST_POSTS, sizeOf(empty).height));
  const kiln: Kiln = { id, program: value.program === 'glaze' ? 'glaze' : 'bisque', posts };
  return spareHeight(kiln, []) >= 0 ? kiln : { ...kiln, posts: [] };
}

function parseStroke(value: unknown): Stroke[] {
  if (!isRecord(value) || !Array.isArray(value.points)) return [];
  const glaze = GLAZES.find((id) => id === value.glaze);
  const { size, points } = value;
  const isWhole = points.length >= 2 && points.length % 2 === 0 && points.every((number) => isWithin(number, -10, 100));
  return glaze && isWithin(size, 0.05, 5) && isWhole ? [{ glaze, size, points }] : [];
}

function parseStrokes(value: unknown): Stroke[] {
  const strokes = Array.isArray(value) ? value.flatMap(parseStroke) : [];
  return numbersIn(strokes) <= MOST_NUMBERS * 1.1 ? strokes : [];
}

const SHAPES: ShapeName[] = ['plate', 'bowl', 'cup', 'pot', 'vase', 'bottle'];

function parseDemand(value: unknown): Demand {
  if (!isRecord(value) || !isCount(value.until, 1)) return FIRST_DEMAND;
  const shape = SHAPES.find((name) => name === value.shape);
  const glaze = GLAZES.find((id) => id === value.glaze);
  return shape && glaze ? { shape, glaze, until: value.until } : FIRST_DEMAND;
}

const parseSales = (value: unknown): Sale[] =>
  Array.isArray(value)
    ? value.flatMap((sale) => (isRecord(sale) && typeof sale.design === 'string' && isCount(sale.day, 1) ? [{ design: sale.design, day: sale.day }] : []))
    : [];

/** Puts pieces back in the kiln one by one, and leaves out those that do not fit. */
function reload(kiln: Kiln, pieces: Piece[], places: (Place | null)[]): { kiln: Kiln; shelf: Piece[] } {
  let shelf = pieces;
  places.forEach((place, i) => {
    const piece = shelf[i]!;
    if (!place || place.kiln !== kiln.id || place.level > kiln.posts.length || !canFire(piece) || programFor(piece) !== kiln.program) return;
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
    mouldParts: value.mouldParts === 1 || value.mouldParts === 2 ? value.mouldParts : 0,
    stage,
    moisture: stage !== 'raw' ? 0 : isWithin(value.moisture, 0, 1) ? value.moisture : fresh.moisture,
    drying: DRYING_METHODS.find((method) => method === value.drying) ?? fresh.drying,
    dips: stage !== 'raw' && Array.isArray(value.dips) ? value.dips.flatMap(parseDip).slice(0, MAX_DIPS) : [],
    strokes: stage !== 'raw' ? parseStrokes(value.strokes) : [],
    isFootWiped: value.isFootWiped === true,
    heat: isWithin(value.heat, 0.5, 1.5) ? value.heat : fresh.heat,
    scorch: parseScorch(value.scorch),
    damage: parseDamage(value.damage),
  };
}

function parseMoulds(value: unknown): Mould[] {
  if (!Array.isArray(value)) return [];
  const moulds = value.flatMap((item): Omit<Mould, 'id'>[] => {
    if (!isRecord(item) || !isCount(item.left, 1) || item.left > MOULD_LIFE) return [];
    const clay = parseClay(item.clay);
    const soaked = isCount(item.soaked, 0) ? Math.min(item.soaked, CASTS_A_DAY) : 0;
    return clay ? [{ clay, parts: item.parts === 1 ? 1 : 2, left: item.left, soaked }] : [];
  });
  return moulds.slice(0, MOST_MOULDS).map((mould, i) => ({ id: i + 1, ...mould }));
}

/** Returns null if the text is not a save this version understands. Skips single damaged pots. */
export function parseSave(text: string): SaveState | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(data) || ![1, 2, 3, 4].includes(data.schemaVersion as number) || !Array.isArray(data.shelf)) return null;
  const { owned: bought, kilns: saved } = data;
  const owned = ITEMS.filter((item) => Array.isArray(bought) && bought.includes(item));
  const pieces: Piece[] = [];
  const places: (Place | null)[] = [];
  for (const item of data.shelf) {
    const piece = parsePiece(item, pieces.length + 1);
    if (!piece || pieces.length >= shelfSpace(owned)) continue;
    pieces.push(piece);
    places.push(parsePlace((item as Record<string, unknown>).place));
  }
  const ownKilns = KILN_IDS.filter((id) => (owned as string[]).includes(id));
  let shelf = pieces;
  const kilns = (ownKilns.length > 0 ? ownKilns : (['shared'] as const)).map((id) => {
    const old = Array.isArray(saved) ? saved.find((kiln) => isRecord(kiln) && kiln.id === id) : id === 'shared' ? data.kiln : undefined;
    const loaded = reload(parseKiln(old, id), shelf, places);
    shelf = loaded.shelf;
    return loaded.kiln;
  });
  const wheel = parseClay(data.wheel);
  const claySize = CLAY_SIZES.find((size) => size === data.claySize) ?? 'medium';
  return {
    schemaVersion: 4,
    day: isCount(data.day, 1) ? data.day : 1,
    money: isCount(data.money, 0) ? data.money : START_MONEY,
    clayStock: isWithin(data.clayStock, 0, 1e9) ? data.clayStock : START_CLAY - LUMPS[claySize],
    wheel,
    technique: wheel ? (wheel.sides ? 'hand' : 'wheel') : (TECHNIQUES.find((known) => known === data.technique) ?? 'wheel'),
    hasLump: data.hasLump !== false,
    claySize,
    shelf,
    moulds: parseMoulds(data.moulds),
    kilns,
    kilnId: kilns.find(({ id }) => id === data.kilnId)?.id ?? kilns[0]!.id,
    owned,
    reputation: isCount(data.reputation, 0) ? data.reputation : 0,
    venue: isCount(data.venue, 0) && data.venue < VENUES.length ? data.venue : 0,
    demand: parseDemand(data.demand),
    sales: parseSales(data.sales),
  };
}

const rounded = (values: number[], steps = 10000) => values.map((value) => Math.round(value * steps) / steps);
const compact = ({ radius, height, volume, floor, sides }: Clay): Clay => ({
  radius: rounded(radius),
  height: rounded(height),
  volume: rounded(volume),
  floor,
  ...(sides && { sides: { out: rounded(sides.out, 1000), share: rounded(sides.share, 1000) } }),
});

export function serializeGame(): string {
  const { day, money, clayStock, clay, claySize, technique, isShaped, collapse, shelf, moulds, kilns, kilnId, owned, reputation, venue, demand, sales } = useGameStore.getState();
  const save: SaveState = {
    schemaVersion: 4,
    day,
    money,
    clayStock,
    wheel: clay && isShaped && !collapse ? compact(clay) : null,
    hasLump: clay !== null,
    claySize,
    technique,
    shelf: shelf.map((piece) => ({ ...piece, clay: compact(piece.clay) })),
    // One that is worn out only stays on the table until the next one is chosen.
    moulds: moulds.filter(({ left }) => left > 0).map((mould) => ({ ...mould, clay: compact(mould.clay) })),
    kilns,
    kilnId,
    owned,
    reputation,
    venue,
    demand,
    sales,
  };
  return JSON.stringify(save);
}

/** Replaces the whole game. */
export function applySave({ schemaVersion: _version, wheel, hasLump, ...game }: SaveState) {
  useGameStore.setState({
    ...game,
    clay: wheel ?? (hasLump ? newLump(game.claySize, game.technique) : null),
    tool: game.technique === 'hand' ? 'pinch' : 'shape',
    isShaped: wheel !== null,
    collapse: null,
    warning: null,
    view: 'wheel',
    selectedPiece: null,
    level: 0,
    mouldId: null,
    firings: [],
    news: null,
  });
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
    applySave(save);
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
  const saved = ['clay', 'claySize', 'technique', 'collapse', 'shelf', 'moulds', 'day', 'money', 'clayStock', 'kilns', 'owned', 'demand', 'venue'] as const;
  useGameStore.subscribe((now, before) => {
    if (saved.every((key) => now[key] === before[key])) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(flush, SAVE_DELAY_MS);
  });
  // Phones often close an app without warning once it is hidden.
  document.addEventListener('visibilitychange', () => document.hidden && flush());
  window.addEventListener('pagehide', flush);
}
