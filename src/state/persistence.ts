import { createClay, innerRadius, LUMPS, RINGS } from '../clay/clay';
import { START_CLAY, START_MONEY } from '../economy/prices';
import { MAX_DIPS } from '../glaze/layers';
import { CLAY_SIZES, DRYING_METHODS, GLAZES, type Clay, type ClaySize, type Damage, type Dip, type Piece } from '../types';
import { canFire, newPiece, SHELF_SPACE, useGameStore } from './gameStore';

export const SAVE_KEY = 'pottery-game:save';
/** Keeps the last save that could not be read, so it can still be rescued. */
export const BACKUP_KEY = 'pottery-game:save-backup';
const SAVE_DELAY_MS = 300;

/** Version 1 had only the wheel and the shelf. */
export interface SaveState {
  schemaVersion: 2;
  day: number;
  money: number;
  clayStock: number;
  /** The pot on the wheel, or null for a fresh lump. */
  wheel: Clay | null;
  /** False when there was no clay for a new lump. */
  hasLump: boolean;
  claySize: ClaySize;
  shelf: Piece[];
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
  return value.kind === 'crack' && isCount(value.ring, 0) && value.ring < RINGS ? { kind: 'crack', ring: value.ring } : null;
}

/** Anything missing or damaged, apart from the shape, falls back to a freshly thrown pot. */
function parsePiece(value: unknown, id: number): Piece | null {
  if (!isRecord(value)) return null;
  const clay = parseClay(value.clay);
  if (!clay) return null;
  const fresh = newPiece(id, clay);
  const stage = (['raw', 'bisque', 'finished'] as const).find((known) => known === value.stage) ?? fresh.stage;
  const piece: Piece = {
    ...fresh,
    stage,
    moisture: stage !== 'raw' ? 0 : isWithin(value.moisture, 0, 1) ? value.moisture : fresh.moisture,
    drying: DRYING_METHODS.find((method) => method === value.drying) ?? fresh.drying,
    dips: stage !== 'raw' && Array.isArray(value.dips) ? value.dips.flatMap(parseDip).slice(0, MAX_DIPS) : [],
    isFootWiped: value.isFootWiped === true,
    heat: isWithin(value.heat, 0.5, 1.5) ? value.heat : fresh.heat,
    damage: parseDamage(value.damage),
  };
  return { ...piece, isInKiln: value.isInKiln === true && canFire(piece) };
}

/** Returns null if the text is not a save this version understands. Skips single damaged pots. */
export function parseSave(text: string): SaveState | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(data) || (data.schemaVersion !== 1 && data.schemaVersion !== 2) || !Array.isArray(data.shelf)) return null;
  const shelf: Piece[] = [];
  for (const item of data.shelf) {
    const piece = parsePiece(item, shelf.length + 1);
    if (piece && shelf.length < SHELF_SPACE) shelf.push(piece);
  }
  const claySize = CLAY_SIZES.find((size) => size === data.claySize) ?? 'medium';
  return {
    schemaVersion: 2,
    day: isCount(data.day, 1) ? data.day : 1,
    money: isCount(data.money, 0) ? data.money : START_MONEY,
    clayStock: isWithin(data.clayStock, 0, 1e9) ? data.clayStock : START_CLAY - LUMPS[claySize],
    wheel: parseClay(data.wheel),
    hasLump: data.hasLump !== false,
    claySize,
    shelf,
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
  const { day, money, clayStock, clay, claySize, isShaped, collapse, shelf } = useGameStore.getState();
  const save: SaveState = {
    schemaVersion: 2,
    day,
    money,
    clayStock,
    wheel: clay && isShaped && !collapse ? compact(clay) : null,
    hasLump: clay !== null,
    claySize,
    shelf: shelf.map((piece) => ({ ...piece, clay: compact(piece.clay) })),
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
  const saved = ['clay', 'claySize', 'collapse', 'shelf', 'day', 'money', 'clayStock'] as const;
  useGameStore.subscribe((now, before) => {
    if (saved.every((key) => now[key] === before[key])) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(flush, SAVE_DELAY_MS);
  });
  // Phones often close an app without warning once it is hidden.
  document.addEventListener('visibilitychange', () => document.hidden && flush());
  window.addEventListener('pagehide', flush);
}
