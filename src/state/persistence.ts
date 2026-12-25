import { innerRadius, RINGS } from '../clay/clay';
import { CLAY_SIZES, type Clay, type ClaySize, type Piece } from '../types';
import { SHELF_SPACE, useGameStore } from './gameStore';

export const SAVE_KEY = 'pottery-game:save';
/** Keeps the last save that could not be read, so it can still be rescued. */
export const BACKUP_KEY = 'pottery-game:save-backup';
const SAVE_DELAY_MS = 300;

export interface SaveState {
  schemaVersion: 1;
  /** The pot on the wheel, or null for a fresh lump. */
  wheel: Clay | null;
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

/** Returns null if the text is not a save this version understands. Skips single damaged pots. */
export function parseSave(text: string): SaveState | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(data) || data.schemaVersion !== 1 || !Array.isArray(data.shelf)) return null;
  const shelf: Piece[] = [];
  for (const item of data.shelf) {
    const clay = isRecord(item) ? parseClay(item.clay) : null;
    if (clay && shelf.length < SHELF_SPACE) shelf.push({ id: shelf.length + 1, clay });
  }
  return {
    schemaVersion: 1,
    wheel: parseClay(data.wheel),
    claySize: CLAY_SIZES.find((size) => size === data.claySize) ?? 'medium',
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
  const { clay, claySize, isShaped, collapse, shelf } = useGameStore.getState();
  const save: SaveState = {
    schemaVersion: 1,
    wheel: isShaped && !collapse ? compact(clay) : null,
    claySize,
    shelf: shelf.map((piece) => ({ id: piece.id, clay: compact(piece.clay) })),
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
    useGameStore.getState().startLump(save.claySize);
    useGameStore.setState({ shelf: save.shelf, ...(save.wheel && { clay: save.wheel, isShaped: true }) });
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
  const saved = ['clay', 'claySize', 'collapse', 'shelf'] as const;
  useGameStore.subscribe((now, before) => {
    if (saved.every((key) => now[key] === before[key])) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(flush, SAVE_DELAY_MS);
  });
  // Phones often close an app without warning once it is hidden.
  document.addEventListener('visibilitychange', () => document.hidden && flush());
  window.addEventListener('pagehide', flush);
}
