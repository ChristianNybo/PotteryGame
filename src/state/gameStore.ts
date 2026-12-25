import { create } from 'zustand';
import { createClay, LUMPS, volumeOf } from '../clay/clay';
import { isSoft } from '../clay/drying';
import { passNight, type Firing, type Night } from '../economy/night';
import { BAG, FOUND_CLAY, KILN_SPACE, kilnCost, priceOf, START_CLAY, START_MONEY } from '../economy/prices';
import { MAX_DIPS } from '../glaze/layers';
import { CLAY_SIZES, type Clay, type ClaySize, type Dip, type DryingMethod, type GlazeId, type Piece, type Tool, type View, type Weakness } from '../types';

export const SHELF_SPACE = 12;

export interface News extends Pick<Night, 'cracked' | 'dried'> {
  hasFoundClay: boolean;
}

export interface GameState {
  day: number;
  /** Coins, before tonight's firing is paid. Use `spendable` for what is left to spend. */
  money: number;
  /** Clay in the bag, in cubic centimetres. */
  clayStock: number;
  /** The pot on the wheel, as it was when the finger last let go. Null when there is no clay left. */
  clay: Clay | null;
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
  /** The bucket that is ready for dipping. */
  glaze: GlazeId;
  /** Pieces from last night's kiln that have not been looked at yet. */
  firings: Firing[];
  news: News | null;
  setTool: (tool: Tool) => void;
  setView: (view: View) => void;
  toggleCutaway: () => void;
  setWarning: (warning: Weakness | null) => void;
  /** Called each time the finger lets go. */
  saveShape: (clay: Clay) => void;
  fold: (cause: Weakness) => void;
  /** Replaces what is on the wheel with a fresh lump. The old clay goes back in the bag. */
  startLump: (size: ClaySize) => boolean;
  /** Moves the pot to the shelf and starts a new lump. Returns false if that is not possible. */
  keepPot: () => boolean;
  selectPiece: (id: number | null) => void;
  /** Puts a soft pot from the shelf on the wheel. A pot that was there takes its place on the shelf. */
  reshapePiece: (id: number) => void;
  /** Gives the clay back if the piece was never fired. */
  discardPiece: (id: number) => void;
  setDrying: (id: number, method: DryingMethod) => void;
  /** Books a place in tonight's kiln, or gives it up. Returns false if there is no room or money. */
  toggleKiln: (id: number) => boolean;
  startGlazing: (id: number) => void;
  setGlaze: (glaze: GlazeId) => void;
  addDip: (id: number, dip: Dip) => void;
  wipeFoot: (id: number) => void;
  washOff: (id: number) => void;
  /** Returns the price, or 0 if the piece cannot be sold. */
  sellPiece: (id: number) => number;
  buyClay: () => boolean;
  endDay: (random?: () => number) => void;
  /** Goes on to the next piece from the kiln, or to the shelf after the last one. */
  nextFiring: () => void;
  closeNews: () => void;
}

/** Coins that are not needed for tonight's firing. */
export const spendable = ({ money, shelf }: Pick<GameState, 'money' | 'shelf'>) => money - kilnCost(shelf);
export const kilnLoad = (shelf: Piece[]) => shelf.filter(({ isInKiln }) => isInKiln).length;

/** Whether a piece can go in the kiln, apart from room and money. Leather-hard clay is allowed, and risky. */
export const canFire = (piece: Piece) =>
  !piece.damage && (piece.stage === 'raw' ? !isSoft(piece) : piece.stage === 'bisque' && piece.dips.length > 0);
export const canSell = ({ stage, isInKiln }: Piece) => stage !== 'raw' && !isInKiln;

const nextId = (shelf: Piece[]) => Math.max(0, ...shelf.map(({ id }) => id)) + 1;
export const newPiece = (id: number, clay: Clay): Piece => ({
  id,
  clay,
  stage: 'raw',
  moisture: 1,
  drying: 'shelf',
  dips: [],
  isFootWiped: false,
  heat: 1,
  damage: null,
  isInKiln: false,
});

/** Puts a lump on the wheel, or a smaller one if there is too little clay. */
function freshLump(size: ClaySize, stock: number) {
  const affordable = CLAY_SIZES.slice(0, CLAY_SIZES.indexOf(size) + 1).findLast((smaller) => LUMPS[smaller] <= stock);
  return {
    clay: affordable ? createClay(affordable) : null,
    claySize: affordable ?? size,
    clayStock: affordable ? stock - LUMPS[affordable] : stock,
    isShaped: false,
    warning: null,
    collapse: null,
  };
}

export const useGameStore = create<GameState>()((set, get) => {
  /** Clay in the bag once the wheel has been cleared. */
  const allClay = () => {
    const { clay, clayStock } = get();
    return clayStock + (clay ? volumeOf(clay) : 0);
  };
  const change = (id: number, update: (piece: Piece) => Partial<Piece>) =>
    set(({ shelf }) => ({ shelf: shelf.map((piece) => (piece.id === id ? { ...piece, ...update(piece) } : piece)) }));
  const find = (id: number) => get().shelf.find((piece) => piece.id === id);

  return {
    day: 1,
    money: START_MONEY,
    ...freshLump('medium', START_CLAY),
    shelf: [],
    tool: 'shape',
    view: 'wheel',
    isCutaway: false,
    selectedPiece: null,
    glaze: 'celadon',
    firings: [],
    news: null,
    setTool: (tool) => set({ tool }),
    setView: (view) => set({ view, ...(view === 'wheel' && { selectedPiece: null }) }),
    toggleCutaway: () => set(({ isCutaway }) => ({ isCutaway: !isCutaway })),
    setWarning: (warning) => {
      if (get().warning !== warning) set({ warning });
    },
    saveShape: (clay) => set({ clay, isShaped: true }),
    fold: (collapse) => set({ collapse, warning: null }),
    startLump: (size) => {
      if (LUMPS[size] > allClay()) return false;
      set({ ...freshLump(size, allClay()), tool: 'shape' });
      return true;
    },
    keepPot: () => {
      const { shelf, clay, claySize, clayStock, isShaped, collapse } = get();
      if (!clay || !isShaped || collapse || shelf.length >= SHELF_SPACE) return false;
      set({ ...freshLump(claySize, clayStock), shelf: [...shelf, newPiece(nextId(shelf), clay)], tool: 'shape' });
      return true;
    },
    selectPiece: (selectedPiece) => set({ selectedPiece }),
    reshapePiece: (id) => {
      const { shelf, clay, clayStock, isShaped, collapse } = get();
      const chosen = find(id);
      if (!chosen || !isSoft(chosen)) return;
      const swapped = clay && isShaped && !collapse ? newPiece(nextId(shelf), clay) : null;
      set({
        clay: chosen.clay,
        clayStock: swapped ? clayStock : allClay(),
        isShaped: true,
        warning: null,
        collapse: null,
        shelf: shelf.flatMap((piece) => (piece !== chosen ? [piece] : swapped ? [swapped] : [])),
        selectedPiece: null,
        view: 'wheel',
      });
    },
    discardPiece: (id) => {
      const piece = find(id);
      if (!piece) return;
      set(({ shelf, clayStock }) => ({
        shelf: shelf.filter((other) => other !== piece),
        clayStock: clayStock + (piece.stage === 'raw' ? volumeOf(piece.clay) : 0),
        selectedPiece: null,
      }));
    },
    setDrying: (id, drying) => change(id, () => ({ drying })),
    toggleKiln: (id) => {
      const { shelf, money } = get();
      const piece = find(id);
      if (!piece || !canFire(piece)) return false;
      const next = shelf.map((other) => (other === piece ? { ...piece, isInKiln: !piece.isInKiln } : other));
      if (!piece.isInKiln && (kilnLoad(next) > KILN_SPACE || kilnCost(next) > money)) return false;
      set({ shelf: next });
      return true;
    },
    startGlazing: (id) => {
      if (find(id)?.stage !== 'bisque') return;
      // Taken out of the kiln, since the glaze is about to change.
      change(id, () => ({ isInKiln: false }));
      set({ selectedPiece: id, view: 'glaze' });
    },
    setGlaze: (glaze) => set({ glaze }),
    addDip: (id, dip) =>
      change(id, ({ dips }) => (dips.length < MAX_DIPS ? { dips: [...dips, dip], isFootWiped: false } : {})),
    wipeFoot: (id) => change(id, () => ({ isFootWiped: true })),
    washOff: (id) => change(id, () => ({ dips: [], isFootWiped: false })),
    sellPiece: (id) => {
      const piece = find(id);
      if (!piece || !canSell(piece)) return 0;
      const { total } = priceOf(piece);
      set(({ shelf, money }) => ({ money: money + total, shelf: shelf.filter((other) => other !== piece), selectedPiece: null }));
      return total;
    },
    buyClay: () => {
      if (spendable(get()) < BAG.price) return false;
      set(({ money, clayStock }) => ({ money: money - BAG.price, clayStock: clayStock + BAG.clay }));
      const { clay, claySize, clayStock } = get();
      if (!clay) set(freshLump(claySize, clayStock));
      return true;
    },
    endDay: (random = Math.random) => {
      const { shelf, money, day, claySize } = get();
      const night = passNight(shelf, random);
      const left = money - kilnCost(shelf);
      const hasNothing = allClay() < LUMPS.small && left < BAG.price && !night.shelf.some((piece) => canSell(piece));
      const { cracked, dried } = night;
      set({
        day: day + 1,
        money: left,
        shelf: night.shelf,
        firings: night.firings,
        news: cracked.length > 0 || dried.length > 0 || hasNothing ? { cracked, dried, hasFoundClay: hasNothing } : null,
        view: night.firings.length > 0 ? 'kiln' : 'shelf',
        selectedPiece: null,
      });
      if (hasNothing) set(freshLump(claySize, allClay() + FOUND_CLAY));
    },
    nextFiring: () =>
      set(({ firings }) => ({ firings: firings.slice(1), ...(firings.length <= 1 && { view: 'shelf' }) })),
    closeNews: () => set({ news: null }),
  };
});
