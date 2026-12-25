import { create } from 'zustand';
import type { Coat } from '../glaze/layers';
import type { BrushSize } from '../glaze/strokes';

/** Room that the buttons take at each edge of the screen, in pixels. The camera keeps the pot clear of them. */
export interface Insets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** The dip that is going on right now. */
export interface Dipping {
  /** Share of the pot that is covered, from 0 to 1. */
  covered: number;
  coat: Coat;
}

interface ViewState extends Insets {
  dipping: Dipping | null;
  brush: BrushSize;
  /** The banding wheel turns by itself. */
  isSpinning: boolean;
  setDipping: (dipping: Dipping | null) => void;
  setInsets: (insets: Insets) => void;
}

export const useViewStore = create<ViewState>()((set, get) => ({
  top: 0,
  bottom: 0,
  left: 0,
  right: 0,
  dipping: null,
  brush: 'broad',
  isSpinning: false,
  setDipping: (dipping) => {
    const now = get().dipping;
    if (now?.covered !== dipping?.covered || now?.coat !== dipping?.coat) set({ dipping });
  },
  setInsets: (insets) => {
    const now = get();
    if ((Object.keys(insets) as (keyof Insets)[]).some((edge) => insets[edge] !== now[edge])) set(insets);
  },
}));
