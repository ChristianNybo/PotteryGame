import { strings } from '../i18n/en';
import { sfx } from '../services/sfx';
import { useGameStore } from '../state/gameStore';
import { CLAY_SIZES } from '../types';
import { ClayIcon } from './icons';
import { Panel } from './Panel';

const ICON_SIZES = { small: 'scale-75', medium: 'scale-100', large: 'scale-140' };

/** Chooses how much clay to start with. */
export function NewClayPanel({ onClose }: { onClose: () => void }) {
  const isShaped = useGameStore((state) => state.isShaped && !state.collapse);
  const startLump = useGameStore((state) => state.startLump);
  return (
    <Panel title={strings.newClay} closeLabel={strings.close} onClose={onClose}>
      {isShaped && <p className="px-1 text-stone-600">{strings.newClayNote}</p>}
      <div className="flex flex-col gap-2">
        {CLAY_SIZES.map((size) => (
          <button
            key={size}
            type="button"
            onClick={() => {
              startLump(size);
              sfx.slap();
              onClose();
            }}
            className="flex min-h-16 items-center gap-4 rounded-2xl bg-stone-100 px-4 text-left active:bg-stone-200"
          >
            <span className={`grid size-10 place-items-center text-amber-800 ${ICON_SIZES[size]}`}>
              <ClayIcon />
            </span>
            <span>
              <span className="block text-lg font-bold">{strings.sizes[size].name}</span>
              <span className="block text-sm text-stone-600">{strings.sizes[size].about}</span>
            </span>
          </button>
        ))}
      </div>
    </Panel>
  );
}
