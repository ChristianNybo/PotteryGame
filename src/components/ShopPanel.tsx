import { useRef, useState } from 'react';
import { VENUES } from '../economy/market';
import { SHOP } from '../economy/shop';
import { CATALOG } from '../glaze/catalog';
import { strings } from '../i18n/en';
import { sfx } from '../services/sfx';
import { downloadBackup, readBackup } from '../state/backup';
import { canBuy, spendable, useGameStore } from '../state/gameStore';
import { applySave, type SaveState } from '../state/persistence';
import { ITEMS, type ItemId } from '../types';
import { BrushIcon, KilnIcon, MouldIcon, ShelfIcon } from './icons';
import { Panel } from './Panel';

function ItemIcon({ item }: { item: ItemId }) {
  if (item === 'turquoise' || item === 'copper') {
    return <span className="size-7 rounded-full border border-stone-400" style={{ background: CATALOG[item].fired }} />;
  }
  if (item === 'brush') return <BrushIcon />;
  if (item === 'casting') return <MouldIcon />;
  return item === 'shelf' || item === 'bigShelf' ? <ShelfIcon /> : <KilnIcon />;
}

/** How far it is to the next place to sell. */
function Reputation() {
  const venue = useGameStore((state) => state.venue);
  const reputation = useGameStore((state) => state.reputation);
  const next = VENUES[venue + 1];
  const { id, reputation: from } = VENUES[venue]!;
  return (
    <div className="rounded-2xl bg-stone-100 p-3">
      <p className="font-bold">{strings.venues[id]}</p>
      {next ? (
        <>
          <div className="my-1.5 h-2 overflow-hidden rounded-full bg-stone-300">
            <div
              className="h-full rounded-full bg-[#9a4a26]"
              style={{ width: `${Math.min(Math.max((reputation - from) / (next.reputation - from), 0), 1) * 100}%` }}
            />
          </div>
          <p className="text-sm text-stone-600 tabular-nums">
            {reputation >= next.reputation ? strings.venueTomorrow(strings.venues[next.id]) : strings.nextVenue(strings.venues[next.id], reputation, next.reputation)}
          </p>
        </>
      ) : (
        <p className="text-sm text-stone-600">{strings.bestVenue}</p>
      )}
    </div>
  );
}

function Backup() {
  const input = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<SaveState | 'unreadable' | null>(null);
  const day = useGameStore((state) => state.day);
  if (found && found !== 'unreadable') {
    return (
      <div className="flex flex-col gap-2">
        <p className="font-semibold">{strings.replaceGame(found.day, found.money)}</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => applySave(found)} className="danger">
            {strings.replace}
          </button>
          <button type="button" onClick={() => setFound(null)} className="secondary">
            {strings.cancel}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-stone-600">{found ? strings.unreadableBackup : strings.backupNote}</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => downloadBackup(day)} className="secondary">
          {strings.saveBackup}
        </button>
        <button type="button" onClick={() => input.current?.click()} className="secondary">
          {strings.openBackup}
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async ({ target }) => {
          const file = target.files?.[0];
          target.value = '';
          if (file) setFound((await readBackup(file)) ?? 'unreadable');
        }}
      />
    </div>
  );
}

/** Everything that makes the studio grow. */
export function ShopPanel({ onClose }: { onClose: () => void }) {
  const state = useGameStore();
  const offered = ITEMS.filter((item) => !state.owned.includes(item));
  return (
    <Panel title={strings.shop} closeLabel={strings.close} onClose={onClose} aside={<span className="font-bold tabular-nums">{strings.coins(spendable(state))}</span>}>
      <Reputation />
      <div className="flex flex-col gap-2">
        {offered.map((item) => {
          const { price, after } = SHOP[item];
          const isLocked = after !== undefined && !state.owned.includes(after);
          return (
            <div key={item} className="flex items-center gap-3 rounded-2xl bg-stone-100 p-2.5">
              <span className="grid size-10 shrink-0 place-items-center text-amber-800">
                <ItemIcon item={item} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{strings.items[item].name}</span>
                <span className="block text-sm leading-snug text-stone-600">{isLocked ? strings.buyFirst(strings.items[after].name) : strings.items[item].about}</span>
              </span>
              <button
                type="button"
                aria-label={strings.buy(strings.items[item].name, price)}
                disabled={!canBuy(state, item)}
                onClick={() => state.buyItem(item) && sfx.sell()}
                className="primary !min-h-12 !flex-none tabular-nums"
              >
                {price}
              </button>
            </div>
          );
        })}
        {offered.length === 0 && <p className="px-1 text-stone-600">{strings.ownsAll}</p>}
      </div>
      <Backup />
    </Panel>
  );
}
