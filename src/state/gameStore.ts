import { create } from 'zustand';
import { createClay } from '../clay/clay';
import type { Clay, ClaySize, Piece, Tool, View, Weakness } from '../types';

export const SHELF_SPACE = 12;

export interface GameState {
  /** The pot on the wheel, as it was when the finger last let go. */
  clay: Clay;
  claySize: ClaySize;
  /** False for a fresh lump. */
  isShaped: boolean;
  shelf: Piece[];
  tool: Tool;
  view: View;
  /** Shows half of the pot, coloured by thickness. */
  isCutaway: boolean;
  /** Why the pot wobbles right now. */
  warning: Weakness | null;
  /** Why the pot on the wheel folded. */
  collapse: Weakness | null;
  selectedPiece: number | null;
  setTool: (tool: Tool) => void;
  setView: (view: View) => void;
  toggleCutaway: () => void;
  setWarning: (warning: Weakness | null) => void;
  /** Called each time the finger lets go. */
  saveShape: (clay: Clay) => void;
  fold: (cause: Weakness) => void;
  /** Replaces what is on the wheel with a fresh lump. */
  startLump: (size: ClaySize) => void;
  /** Moves the pot to the shelf and starts a new lump. Returns false if that is not possible. */
  keepPot: () => boolean;
  selectPiece: (id: number | null) => void;
  /** Puts a pot from the shelf on the wheel. A pot that was there takes its place on the shelf. */
  reshapePiece: (id: number) => void;
  recyclePiece: (id: number) => void;
}

const nextId = (shelf: Piece[]) => Math.max(0, ...shelf.map(({ id }) => id)) + 1;
const freshLump = (claySize: ClaySize) => ({
  clay: createClay(claySize),
  claySize,
  isShaped: false,
  warning: null,
  collapse: null,
});

export const useGameStore = create<GameState>()((set, get) => ({
  ...freshLump('medium'),
  shelf: [],
  tool: 'shape',
  view: 'wheel',
  isCutaway: false,
  selectedPiece: null,
  setTool: (tool) => set({ tool }),
  setView: (view) => set({ view, selectedPiece: null }),
  toggleCutaway: () => set(({ isCutaway }) => ({ isCutaway: !isCutaway })),
  setWarning: (warning) => {
    if (get().warning !== warning) set({ warning });
  },
  saveShape: (clay) => set({ clay, isShaped: true }),
  fold: (collapse) => set({ collapse, warning: null }),
  startLump: (size) => set({ ...freshLump(size), tool: 'shape' }),
  keepPot: () => {
    const { shelf, clay, claySize, isShaped, collapse } = get();
    if (!isShaped || collapse || shelf.length >= SHELF_SPACE) return false;
    set({ ...freshLump(claySize), shelf: [...shelf, { id: nextId(shelf), clay }], tool: 'shape' });
    return true;
  },
  selectPiece: (selectedPiece) => set({ selectedPiece }),
  reshapePiece: (id) => {
    const { shelf, clay, claySize, isShaped, collapse } = get();
    const chosen = shelf.find((piece) => piece.id === id);
    if (!chosen) return;
    const isWorthKeeping = isShaped && !collapse;
    set({
      ...freshLump(claySize),
      clay: chosen.clay,
      isShaped: true,
      shelf: shelf.flatMap((piece) => {
        if (piece !== chosen) return [piece];
        return isWorthKeeping ? [{ id: nextId(shelf), clay }] : [];
      }),
      selectedPiece: null,
      view: 'wheel',
    });
  },
  recyclePiece: (id) =>
    set(({ shelf }) => ({ shelf: shelf.filter((piece) => piece.id !== id), selectedPiece: null })),
}));
