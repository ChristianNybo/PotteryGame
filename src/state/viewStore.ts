import { create } from 'zustand';

/** Room that the buttons take at each edge of the screen, in pixels. The camera keeps the pot clear of them. */
export interface Insets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

interface ViewState extends Insets {
  setInsets: (insets: Insets) => void;
}

export const useViewStore = create<ViewState>()((set, get) => ({
  top: 0,
  bottom: 0,
  left: 0,
  right: 0,
  setInsets: (insets) => {
    const now = get();
    if ((Object.keys(insets) as (keyof Insets)[]).some((edge) => insets[edge] !== now[edge])) set(insets);
  },
}));
