import { create } from 'zustand';
import { CAST_MOISTURE, castOf, CASTS_A_DAY, isOriginal, judgeWall, MOST_MOULDS, MOULD_LIFE, mouldProblem, partsFor, PLASTER, THICKEST_CAST } from '../clay/casting';
import { createClay, LUMPS, volumeOf } from '../clay/clay';
import { createHandClay } from '../clay/sides';
import { isSoft } from '../clay/drying';
import { passNight, type Firing, type Night } from '../economy/night';
import { COPY_FAME, fameOf, FIRST_DEMAND, nextDemand, rememberSale, venueFor, type Market } from '../economy/market';
import { BAG, FOUND_CLAY, kilnCost, priceOf, START_CLAY, START_MONEY } from '../economy/prices';
import { glazesOf, SHOP, shelfSpace } from '../economy/shop';
import { MAX_DIPS } from '../glaze/layers';
import { addShelf, findPlace, fitPosts, inKiln, isLoaded, levelCount, onLevel, programFor, shortestPosts, slideTo, spareHeight } from '../kiln/loading';
import { CLAY_SIZES, type Clay, type ClaySize, type Dip, type DryingMethod, type GlazeId, type ItemId, type Kiln, type KilnId, type Mould, type Piece, type Program, type Stroke, type Technique, type Tool, type View, type Weakness } from '../types';

export interface News extends Pick<Night, 'cracked' | 'dried'> {
  hasFoundClay: boolean;
  hasNewDemand: boolean;
  hasNewVenue: boolean;
}

/** Why a piece cannot go in the kiln. */
export type Refusal = 'unfit' | 'program' | 'money' | 'room' | 'height';

export interface GameState extends Market {
  /** Coins, before tonight's firing is paid. Use `spendable` for what is left to spend. */
  money: number;
  /** Clay in the bag, in cubic centimetres. */
  clayStock: number;
  /** The pot on the wheel, as it was when the finger last let go. Null when there is no clay left. */
  clay: Clay | null;
  claySize: ClaySize;
  /** How the clay on the table is being shaped, and how the next lump will be. */
  technique: Technique;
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
  owned: ItemId[];
  /** Grows with every good piece that is sold. */
  reputation: number;
  /** The shared kiln, or the ones that the player owns. */
  kilns: Kiln[];
  /** The kiln that is being loaded. */
  kilnId: KilnId;
  /** The kiln shelf that is being loaded, or null to look at the whole kiln. */
  level: number | null;
  /** Why the last piece could not go in the kiln. */
  refusal: Refusal | null;
  glaze: GlazeId;
  glazing: 'dip' | 'brush';
  moulds: Mould[];
  /** The mould on the casting table. */
  mouldId: number | null;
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
  startLump: (size: ClaySize, technique?: Technique) => boolean;
  /** Moves the pot to the shelf and starts a new lump. Returns false if that is not possible. */
  keepPot: () => boolean;
  selectPiece: (id: number | null) => void;
  /** Puts a soft pot from the shelf on the wheel. A pot that was there takes its place on the shelf. */
  reshapePiece: (id: number) => void;
  /** Gives the clay back if the piece was never fired. */
  discardPiece: (id: number) => void;
  setDrying: (id: number, method: DryingMethod) => void;
  /** Sets what the kiln will do. Pieces that need the other firing are taken out. */
  setProgram: (program: Program) => void;
  chooseKiln: (id: KilnId) => void;
  setLevel: (level: number | null) => void;
  /** Goes to the kiln, and puts a piece in it if one is given. */
  openKiln: (id?: number) => void;
  /** Puts a piece on a free place. Returns null, or the reason why it was not possible. */
  loadPiece: (id: number, level: number) => Refusal | null;
  movePiece: (id: number, x: number, z: number) => void;
  unloadPiece: (id: number) => void;
  /** Adds a shelf above the top one. Returns false if there is no room. */
  addKilnShelf: () => boolean;
  /** Removes the top shelf if it is empty. */
  removeKilnShelf: () => void;
  /** Makes the posts on a level longer or shorter, as far as the pieces and the lid allow. */
  changePosts: (level: number, by: number) => void;
  startGlazing: (id: number) => void;
  setGlaze: (glaze: GlazeId) => void;
  setGlazing: (glazing: 'dip' | 'brush') => void;
  addStroke: (id: number, stroke: Stroke) => void;
  undoStroke: (id: number) => void;
  addDip: (id: number, dip: Dip) => void;
  wipeFoot: (id: number) => void;
  washOff: (id: number) => void;
  /** Makes a mould of a pot, which is kept. Returns false if that is not possible. */
  makeMould: (id: number) => boolean;
  openCasting: () => void;
  chooseMould: (id: number) => void;
  discardMould: (id: number) => void;
  /** Opens the mould on the table. Returns true if a pot came out in one piece. */
  openMould: (thickness: number) => boolean;
  /** Returns the price, or 0 if the piece cannot be sold. */
  sellPiece: (id: number) => number;
  buyClay: () => boolean;
  buyItem: (item: ItemId) => boolean;
  endDay: (random?: () => number) => void;
  /** Goes on to the next piece from the kiln, or to the shelf after the last one. */
  nextFiring: () => void;
  closeNews: () => void;
}

/** Coins that are not needed for tonight's firing. */
export const spendable = ({ money, shelf }: Pick<GameState, 'money' | 'shelf'>) => Math.max(0, money - kilnCost(shelf));
export const currentKiln = ({ kilns, kilnId }: Pick<GameState, 'kilns' | 'kilnId'>) => kilns.find(({ id }) => id === kilnId)!;
export const canBuy = (state: GameState, item: ItemId) => {
  const { price, after } = SHOP[item];
  return !state.owned.includes(item) && spendable(state) >= price && (!after || state.owned.includes(after));
};
export const canMakeMould = (state: GameState, piece: Piece) =>
  state.owned.includes('casting') &&
  isOriginal(piece) &&
  mouldProblem(piece) === null &&
  state.moulds.length < MOST_MOULDS &&
  spendable(state) >= PLASTER[partsFor(piece.clay)];

export type CastRefusal = 'mould' | 'shelf' | 'soaked' | 'clay';
/** Why nothing can be cast right now, or null if it can. */
export function castRefusal({ moulds, mouldId, shelf, owned, clayStock }: GameState): CastRefusal | null {
  const mould = moulds.find(({ id }) => id === mouldId);
  if (!mould || mould.left === 0) return 'mould';
  if (shelf.length >= shelfSpace(owned)) return 'shelf';
  if (mould.soaked >= CASTS_A_DAY) return 'soaked';
  return volumeOf(castOf(mould, THICKEST_CAST)) > clayStock ? 'clay' : null;
}
export const kilnLoad = (shelf: Piece[]) => shelf.filter(isLoaded).length;

export const isGlazed = ({ dips, strokes }: Pick<Piece, 'dips' | 'strokes'>) => dips.length + strokes.length > 0;
/** Whether a piece can go in the kiln, apart from room and money. Leather-hard clay is allowed, and risky. */
export const canFire = (piece: Piece) =>
  !piece.damage && (piece.stage === 'raw' ? !isSoft(piece) : piece.stage === 'bisque' && isGlazed(piece));
export const canSell = ({ stage, place }: Piece) => stage !== 'raw' && !place;

const nextId = (items: { id: number }[]) => Math.max(0, ...items.map(({ id }) => id)) + 1;
export const newPiece = (id: number, clay: Clay): Piece => ({
  id,
  clay,
  mouldParts: 0,
  stage: 'raw',
  moisture: 1,
  drying: 'shelf',
  dips: [],
  strokes: [],
  isFootWiped: false,
  heat: 1,
  damage: null,
  scorch: null,
  place: null,
});

export const emptyKiln = (id: KilnId): Kiln => ({ id, program: 'bisque', posts: [] });

const FIRST_TOOL: Record<Technique, Tool> = { wheel: 'shape', hand: 'pinch' };
export const newLump = (size: ClaySize, technique: Technique) => (technique === 'hand' ? createHandClay(size) : createClay(size));

/** Puts a lump on the wheel, or a smaller one if there is too little clay. */
function freshLump(size: ClaySize, stock: number, technique: Technique) {
  const affordable = CLAY_SIZES.slice(0, CLAY_SIZES.indexOf(size) + 1).findLast((smaller) => LUMPS[smaller] <= stock);
  return {
    clay: affordable ? newLump(affordable, technique) : null,
    technique,
    tool: FIRST_TOOL[technique],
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

  const setKiln = (kiln: Kiln) => set(({ kilns }) => ({ kilns: kilns.map((other) => (other.id === kiln.id ? kiln : other)) }));

  return {
    day: 1,
    money: START_MONEY,
    ...freshLump('medium', START_CLAY, 'wheel'),
    shelf: [],
    view: 'wheel',
    isCutaway: false,
    selectedPiece: null,
    owned: [],
    reputation: 0,
    venue: 0,
    demand: FIRST_DEMAND,
    sales: [],
    kilns: [emptyKiln('shared')],
    kilnId: 'shared',
    level: 0,
    refusal: null,
    glaze: 'celadon',
    glazing: 'dip',
    moulds: [],
    mouldId: null,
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
    startLump: (size, technique = get().technique) => {
      if (LUMPS[size] > allClay()) return false;
      set(freshLump(size, allClay(), technique));
      return true;
    },
    keepPot: () => {
      const { shelf, clay, claySize, clayStock, isShaped, collapse, technique } = get();
      if (!clay || !isShaped || collapse || shelf.length >= shelfSpace(get().owned)) return false;
      set({ ...freshLump(claySize, clayStock, technique), shelf: [...shelf, newPiece(nextId(shelf), clay)] });
      return true;
    },
    selectPiece: (selectedPiece) => set({ selectedPiece }),
    reshapePiece: (id) => {
      const { shelf, clay, clayStock, isShaped, collapse } = get();
      const chosen = find(id);
      if (!chosen || !isSoft(chosen)) return;
      const technique = chosen.clay.sides ? 'hand' : 'wheel';
      const swapped = clay && isShaped && !collapse ? newPiece(nextId(shelf), clay) : null;
      set({
        clay: chosen.clay,
        technique,
        tool: FIRST_TOOL[technique],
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
    setProgram: (program) => {
      const { kilnId } = get();
      setKiln({ ...currentKiln(get()), program });
      set(({ shelf }) => ({
        shelf: shelf.map((piece) => (piece.place?.kiln === kilnId && programFor(piece) !== program ? { ...piece, place: null } : piece)),
        selectedPiece: null,
        refusal: null,
      }));
    },
    chooseKiln: (kilnId) => set({ kilnId, level: 0, selectedPiece: null, refusal: null }),
    setLevel: (level) => set({ level, selectedPiece: null, refusal: null }),
    openKiln: (id) => {
      const { shelf, kilns, kilnId } = get();
      const piece = id === undefined ? undefined : find(id);
      if (piece) {
        // The kiln where it stands, or else one with the right program, or else an empty one.
        const isEmpty = (kiln: Kiln) => inKiln(shelf, kiln).length === 0;
        const program = programFor(piece);
        const kiln =
          kilns.find((other) => other.id === piece.place?.kiln) ??
          kilns.find((other) => other.program === program && !isEmpty(other)) ??
          kilns.find(isEmpty);
        set({ kilnId: kiln?.id ?? kilnId });
        if (kiln && isEmpty(kiln)) setKiln({ ...kiln, program });
      }
      set({ view: 'kiln', refusal: null, selectedPiece: null, level: piece?.place?.level ?? 0 });
      if (!piece) return;
      if (piece.place) {
        set({ selectedPiece: piece.id });
        return;
      }
      for (let level = 0; level < levelCount(currentKiln(get())); level++) {
        if (get().loadPiece(piece.id, level) === null) return;
      }
    },
    loadPiece: (id, level) => {
      const { shelf, money } = get();
      const kiln = currentKiln(get());
      const refuse = (refusal: Refusal) => {
        set({ refusal });
        return refusal;
      };
      const piece = find(id);
      if (!piece || !canFire(piece) || piece.place) return refuse('unfit');
      if (programFor(piece) !== kiln.program) return refuse('program');
      const place = findPlace(kiln, shelf, piece, level);
      if (!place) return refuse('room');
      const next = shelf.map((other) => (other === piece ? { ...piece, place } : other));
      const fitted = fitPosts(kiln, next);
      if (!fitted) return refuse('height');
      if (kiln.id === 'shared' && kilnCost(next) > money) return refuse('money');
      setKiln(fitted);
      set({ shelf: next, level, selectedPiece: id, refusal: null });
      return null;
    },
    movePiece: (id, x, z) => {
      const { shelf } = get();
      const kiln = currentKiln(get());
      const piece = find(id);
      const place = piece && isLoaded(piece) ? slideTo(kiln, shelf, piece, x, z) : null;
      if (place) change(id, () => ({ place }));
    },
    unloadPiece: (id) => {
      change(id, () => ({ place: null }));
      set({ selectedPiece: null, refusal: null });
    },
    addKilnShelf: () => {
      const { shelf } = get();
      const kiln = currentKiln(get());
      const next = addShelf(kiln, shelf);
      if (!next) return false;
      setKiln(next.kiln);
      set({ shelf: next.pieces, level: next.kiln.posts.length, selectedPiece: null, refusal: null });
      return true;
    },
    removeKilnShelf: () => {
      const { shelf, level } = get();
      const kiln = currentKiln(get());
      const top = kiln.posts.length;
      if (top === 0 || onLevel(shelf, kiln, top).length > 0) return;
      setKiln({ ...kiln, posts: kiln.posts.slice(0, -1) });
      set({ level: level === null ? null : Math.min(level, top - 1) });
    },
    changePosts: (level, by) => {
      const { shelf } = get();
      const kiln = currentKiln(get());
      const now = kiln.posts[level];
      if (now === undefined) return;
      const height = Math.max(now + Math.min(by, Math.floor(spareHeight(kiln, shelf))), shortestPosts(shelf, kiln, level));
      setKiln({ ...kiln, posts: kiln.posts.map((other, i) => (i === level ? height : other)) });
    },
    startGlazing: (id) => {
      if (find(id)?.stage !== 'bisque') return;
      // Taken out of the kiln, since the glaze is about to change.
      change(id, () => ({ place: null }));
      set({ selectedPiece: id, view: 'glaze' });
    },
    setGlaze: (glaze) => set({ glaze }),
    setGlazing: (glazing) => set({ glazing }),
    addStroke: (id, stroke) => change(id, ({ strokes }) => ({ strokes: [...strokes, stroke] })),
    undoStroke: (id) => change(id, ({ strokes }) => ({ strokes: strokes.slice(0, -1) })),
    addDip: (id, dip) =>
      change(id, ({ dips }) => (dips.length < MAX_DIPS ? { dips: [...dips, dip], isFootWiped: false } : {})),
    wipeFoot: (id) => change(id, () => ({ isFootWiped: true })),
    washOff: (id) => change(id, () => ({ dips: [], strokes: [], isFootWiped: false })),
    makeMould: (id) => {
      const piece = find(id);
      if (!piece || !canMakeMould(get(), piece)) return false;
      const parts = partsFor(piece.clay);
      const mould: Mould = { id: nextId(get().moulds), clay: piece.clay, parts, left: MOULD_LIFE, soaked: 0 };
      set(({ money, moulds }) => ({ money: money - PLASTER[parts], moulds: [...moulds, mould], mouldId: mould.id, view: 'casting', selectedPiece: null }));
      return true;
    },
    openCasting: () =>
      set(({ moulds, mouldId }) => {
        const usable = moulds.filter(({ left }) => left > 0);
        return { view: 'casting', selectedPiece: null, moulds: usable, mouldId: (usable.find(({ id }) => id === mouldId) ?? usable[0])?.id ?? null };
      }),
    chooseMould: (mouldId) => set(({ moulds }) => ({ mouldId, moulds: moulds.filter(({ left }) => left > 0) })),
    discardMould: (id) =>
      set(({ moulds }) => {
        const left = moulds.filter((mould) => mould.id !== id);
        return { moulds: left, mouldId: left[0]?.id ?? null };
      }),
    openMould: (thickness) => {
      const { moulds, mouldId, shelf } = get();
      const mould = moulds.find(({ id }) => id === mouldId);
      if (!mould || castRefusal(get()) !== null) return false;
      set({ moulds: moulds.map((other) => (other === mould ? { ...mould, left: mould.left - 1, soaked: mould.soaked + 1 } : other)) });
      // The clay of a torn casting can be used again.
      if (judgeWall(thickness) === 'tears') return false;
      const clay = castOf(mould, thickness);
      const piece: Piece = { ...newPiece(nextId(shelf), clay), mouldParts: mould.parts, moisture: CAST_MOISTURE };
      set(({ clayStock }) => ({ shelf: [...shelf, piece], clayStock: clayStock - volumeOf(clay) }));
      return true;
    },
    sellPiece: (id) => {
      const piece = find(id);
      if (!piece || !canSell(piece)) return 0;
      const { total } = priceOf(piece, get());
      const own = priceOf(piece);
      const quality = fameOf(own.total / own.lines[0]!.amount);
      const fame = piece.mouldParts > 0 ? Math.min(quality, COPY_FAME) : quality;
      set(({ shelf, money, reputation }) => ({
        money: money + total,
        reputation: Math.max(0, reputation + fame),
        sales: rememberSale(piece, get()),
        shelf: shelf.filter((other) => other !== piece),
        selectedPiece: null,
      }));
      return total;
    },
    buyClay: () => {
      if (spendable(get()) < BAG.price) return false;
      set(({ money, clayStock }) => ({ money: money - BAG.price, clayStock: clayStock + BAG.clay }));
      const { clay, claySize, clayStock } = get();
      if (!clay) set(freshLump(claySize, clayStock, get().technique));
      return true;
    },
    buyItem: (item) => {
      if (!canBuy(get(), item)) return false;
      set(({ money, owned }) => ({ money: money - SHOP[item].price, owned: [...owned, item] }));
      if (item === 'smallKiln' || item === 'largeKiln') {
        // The first own kiln replaces the shared one. After that, each can do its own firing.
        set(({ kilns, shelf }) => ({
          kilns: [...kilns.filter(({ id }) => id !== 'shared'), emptyKiln(item)],
          kilnId: item,
          level: 0,
          shelf: shelf.map((piece) => (piece.place?.kiln === 'shared' ? { ...piece, place: null } : piece)),
        }));
      }
      return true;
    },
    endDay: (random = Math.random) => {
      const { shelf, day, claySize, kilns, demand, owned, venue, reputation, moulds } = get();
      const night = passNight(shelf, kilns, random);
      const left = spendable(get());
      const tomorrow = day + 1;
      const hasNewDemand = tomorrow >= demand.until;
      const nextVenue = Math.max(venue, venueFor(reputation));
      const hasNewVenue = nextVenue > venue;
      const hasNothing = allClay() < LUMPS.small && left < BAG.price && !night.shelf.some((piece) => canSell(piece));
      const { cracked, dried } = night;
      set({
        day: tomorrow,
        venue: nextVenue,
        demand: hasNewDemand ? nextDemand(demand, tomorrow, glazesOf(owned), random) : demand,
        money: left,
        shelf: night.shelf,
        moulds: moulds.map((mould) => ({ ...mould, soaked: 0 })),
        firings: night.firings,
        news:
          cracked.length > 0 || dried.length > 0 || hasNothing || hasNewDemand || hasNewVenue
            ? { cracked, dried, hasFoundClay: hasNothing, hasNewDemand, hasNewVenue }
            : null,
        view: night.firings.length > 0 ? 'opening' : 'shelf',
        selectedPiece: null,
        level: 0,
      });
      if (hasNothing) set(freshLump(claySize, allClay() + FOUND_CLAY, get().technique));
    },
    nextFiring: () =>
      set(({ firings }) => ({ firings: firings.slice(1), ...(firings.length <= 1 && { view: 'shelf' }) })),
    closeNews: () => set({ news: null }),
  };
});
