import { useState } from 'react';
import { LUMPS, volumeOf } from '../clay/clay';
import { BAG } from '../economy/prices';
import { strings } from '../i18n/en';
import { sfx } from '../services/sfx';
import { spendable, useGameStore } from '../state/gameStore';
import { CLAY_SIZES, TECHNIQUES } from '../types';
import { ClayIcon } from './icons';
import { Panel } from './Panel';

const ICON_SIZES = { small: 'scale-75', medium: 'scale-100', large: 'scale-140' };

/** Chooses how much clay to start with. */
export function NewClayPanel({ onClose }: { onClose: () => void }) {
  const isShaped = useGameStore((state) => state.isShaped && !state.collapse);
  const startLump = useGameStore((state) => state.startLump);
  const buyClay = useGameStore((state) => state.buyClay);
  const inBag = useGameStore((state) => state.clayStock);
  const canPay = useGameStore((state) => spendable(state) >= BAG.price);
  // The clay on the wheel goes back in the bag first.
  const available = useGameStore((state) => state.clayStock + (state.clay ? volumeOf(state.clay) : 0));
  const [technique, setTechnique] = useState(useGameStore.getState().technique);
  return (
    <Panel title={strings.newClay} closeLabel={strings.close} onClose={onClose}>
      {isShaped && <p className="px-1 text-stone-600">{strings.newClayNote}</p>}
      <div className="flex gap-1.5 p-0.5">
        {TECHNIQUES.map((way) => (
          <button key={way} type="button" aria-pressed={technique === way} onClick={() => setTechnique(way)} className="choice !min-h-12">
            {strings.techniques[way]}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        {CLAY_SIZES.map((size) => (
          <button
            key={size}
            type="button"
            disabled={LUMPS[size] > available}
            onClick={() => {
              startLump(size, technique);
              sfx.slap();
              onClose();
            }}
            className="flex min-h-16 items-center gap-4 rounded-2xl bg-stone-100 px-4 text-left active:bg-stone-200 disabled:opacity-45"
          >
            <span className={`grid size-10 place-items-center text-amber-800 ${ICON_SIZES[size]}`}>
              <ClayIcon />
            </span>
            <span>
              <span className="block text-lg font-bold">{strings.sizes[size].name} · {strings.weight(LUMPS[size])}</span>
              <span className="block text-sm text-stone-600">{strings.sizes[size].about}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 px-1">
        <span className="tabular-nums">{strings.clayLeft(inBag)}</span>
        <button type="button" disabled={!canPay} onClick={() => buyClay() && sfx.slap()} className="secondary max-w-48">
          {strings.buyClay(BAG.clay, BAG.price)}
        </button>
      </div>
    </Panel>
  );
}
