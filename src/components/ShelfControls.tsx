import { useShallow } from 'zustand/react/shallow';
import { useState } from 'react';
import { isOriginal, MOST_MOULDS, mouldProblem, partsFor, PLASTER } from '../clay/casting';
import { crackRisk, isSoft, nightsLeft } from '../clay/drying';
import { measure, nameShape } from '../clay/measure';
import { kilnCost, priceOf } from '../economy/prices';
import { CoinIcon, KilnIcon, MouldIcon } from './icons';
import { ShopPanel } from './ShopPanel';
import { inKiln } from '../kiln/loading';
import { strings } from '../i18n/en';
import { sfx } from '../services/sfx';
import { canFire, canMakeMould, canSell, isGlazed, kilnLoad, useGameStore } from '../state/gameStore';
import { DRYING_METHODS, type Piece } from '../types';

const RISK_COLORS = { safe: 'text-green-800', risky: 'text-amber-800', likely: 'text-red-800' };

function stageName(piece: Piece): string {
  const { stage, moisture, damage } = piece;
  const { stages } = strings;
  if (damage?.kind === 'crack') return stages.cracked;
  if (stage === 'finished') return stages.finished;
  if (stage === 'bisque') return isGlazed(piece) ? stages.glazed : stages.bisque;
  return isSoft(piece) ? stages.wet : moisture > 0 ? stages.leather : stages.dry;
}

function DryingChoice({ piece }: { piece: Piece }) {
  const setDrying = useGameStore((state) => state.setDrying);
  const isAnyRisky = DRYING_METHODS.some((method) => crackRisk(piece, method) !== 'safe');
  return (
    <div>
      <p className="mb-1.5 font-semibold">{strings.dryingTitle}</p>
      <div className="methods flex gap-1.5">
        {DRYING_METHODS.map((method) => {
          const risk = crackRisk(piece, method);
          return (
            <button
              key={method}
              type="button"
              aria-pressed={piece.drying === method}
              onClick={() => setDrying(piece.id, method)}
              className="choice py-1"
            >
              {strings.methods[method]}
              <span className="text-xs font-normal">{strings.nights(nightsLeft(piece, method))}</span>
              <span className={`text-xs ${RISK_COLORS[risk]}`}>{strings.risks[risk]}</span>
            </button>
          );
        })}
      </div>
      {isAnyRisky && <p className="mt-1.5 text-sm text-stone-600">{strings.crackAdvice}</p>}
    </div>
  );
}

const useMarket = () => useGameStore(useShallow(({ day, demand, sales, venue }) => ({ day, demand, sales, venue })));

function PriceTag({ piece }: { piece: Piece }) {
  const market = useMarket();
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm tabular-nums">
      {priceOf(piece, market).lines.map(({ reason, amount }) => (
        <li key={reason} className={amount < 0 ? 'text-red-800' : ''}>
          {strings.reasons[reason]} {reason === 'size' ? amount : amount < 0 ? `−${-amount}` : `+${amount}`}
        </li>
      ))}
    </ul>
  );
}

/** Offers to copy the player's own pots, once there is a casting table. */
function MouldChoice({ piece }: { piece: Piece }) {
  const state = useGameStore();
  if (!state.owned.includes('casting') || !isOriginal(piece)) return null;
  const problem = mouldProblem(piece);
  if (problem || state.moulds.length >= MOST_MOULDS) {
    return <p className="text-sm text-stone-600">{problem ? strings.mouldProblems[problem] : strings.tooManyMoulds}</p>;
  }
  const parts = partsFor(piece.clay);
  return (
    <button type="button" disabled={!canMakeMould(state, piece)} onClick={() => state.makeMould(piece.id) && sfx.slap()} className="secondary !min-h-12 !flex-none">
      {strings.makeMould(parts, PLASTER[parts])}
    </button>
  );
}

function PieceCard({ piece }: { piece: Piece }) {
  const { reshapePiece, discardPiece, startGlazing, sellPiece, openKiln } = useGameStore.getState();
  const market = useMarket();
  const [isAsking, setIsAsking] = useState(false);
  const { id, clay, stage, moisture, damage, place } = piece;
  const hasGlaze = isGlazed(piece);
  const isInKiln = place !== null;
  const { height, width, thinnest, evenness } = measure(clay);
  const isRaw = stage === 'raw';
  const isCracked = damage?.kind === 'crack';
  const isDrying = isRaw && moisture > 0 && !isCracked && !isInKiln;

  if (isAsking) {
    return (
      <div className="card">
        <p className="font-semibold">{isRaw ? strings.recycleQuestion : strings.throwAwayQuestion}</p>
        <div className="buttons flex gap-2">
          <button type="button" onClick={() => discardPiece(id)} className="danger">
            {isRaw ? strings.recycle : strings.throwAway}
          </button>
          <button type="button" onClick={() => setIsAsking(false)} className="secondary">
            {strings.cancel}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div>
        <p className="flex items-baseline justify-between gap-3">
          <span className="text-lg font-bold">{strings.shapes[nameShape(clay)]}</span>
          <span className="font-semibold text-[#9a4a26]">{stageName(piece)}</span>
        </p>
        <p className="tabular-nums">{strings.size(height, width)}</p>
        <p className="text-sm text-stone-600 tabular-nums">
          {strings.evenness[evenness]} · {strings.wall(thinnest)}
        </p>
      </div>
      {isCracked && <p className="font-semibold text-red-800">{strings.crackedNote}</p>}
      {isDrying && <DryingChoice piece={piece} />}
      {isRaw && moisture > 0 && canFire(piece) && <p className="font-semibold text-red-800">{strings.dampWarning}</p>}
      {canSell(piece) && (stage === 'finished' || !hasGlaze) && <PriceTag piece={piece} />}
      <MouldChoice piece={piece} />
      <div className="buttons flex gap-2">
        {!isInKiln && (
          <button type="button" onClick={() => setIsAsking(true)} className="secondary">
            {isRaw ? strings.recycle : strings.throwAway}
          </button>
        )}
        {isSoft(piece) && !isInKiln && (
          <button type="button" onClick={() => reshapePiece(id)} className="secondary">
            {strings.reshape}
          </button>
        )}
        {stage === 'bisque' && !isInKiln && (
          <button type="button" onClick={() => startGlazing(id)} className={hasGlaze ? 'secondary' : 'primary'}>
            {hasGlaze ? strings.changeGlaze : strings.glaze}
          </button>
        )}
        {canFire(piece) && (
          <button type="button" onClick={() => openKiln(id)} className={moisture === 0 ? 'primary' : 'secondary'}>
            {isInKiln ? strings.seeInKiln : strings.putInKiln}
          </button>
        )}
        {canSell(piece) && !hasGlaze && stage !== 'finished' && (
          <button type="button" onClick={() => sellPiece(id) > 0 && sfx.sell()} className="secondary">
            {strings.sell(priceOf(piece, market).total)}
          </button>
        )}
        {stage === 'finished' && (
          <button type="button" onClick={() => sellPiece(id) > 0 && sfx.sell()} className="primary">
            {strings.sell(priceOf(piece, market).total)}
          </button>
        )}
      </div>
    </div>
  );
}

export function ShelfControls() {
  const shelf = useGameStore((state) => state.shelf);
  const selected = useGameStore((state) => state.selectedPiece);
  const piece = shelf.find(({ id }) => id === selected);
  const { demand, day } = useMarket();
  const [isShopping, setIsShopping] = useState(false);
  /** Null when two kilns do different things. */
  const program = useGameStore((state) => {
    const programs = new Set(state.kilns.filter((kiln) => inKiln(state.shelf, kiln).length > 0).map((kiln) => kiln.program));
    return programs.size === 1 ? [...programs][0]! : null;
  });
  const openKiln = useGameStore((state) => state.openKiln);
  const openCasting = useGameStore((state) => state.openCasting);
  const hasCasting = useGameStore((state) => state.owned.includes('casting'));
  const load = kilnLoad(shelf);
  return (
    <>
      <div className="pills">
        {(shelf.some(canFire) || load > 0) && (
          <button type="button" onClick={() => openKiln()} className="pill tabular-nums">
            <KilnIcon />
            {load > 0 ? strings.kilnTonight(program, load, kilnCost(shelf)) : strings.kilnEmpty}
          </button>
        )}
        {!piece && hasCasting && (
          <button type="button" onClick={openCasting} className="pill">
            <MouldIcon />
            {strings.moulds}
          </button>
        )}
        {!piece && (
          <button type="button" onClick={() => setIsShopping(true)} className="pill">
            <CoinIcon />
            {strings.shop}
          </button>
        )}
      </div>
      {piece ? (
        <PieceCard key={piece.id} piece={piece} />
      ) : (
        <div className="chip text-sm">
          <p>{shelf.length === 0 ? strings.emptyShelf : strings.chooseHint}</p>
          <p className="font-semibold">{strings.demand(demand.shape, demand.glaze, demand.until - day)}</p>
        </div>
      )}
      {isShopping && <ShopPanel onClose={() => setIsShopping(false)} />}
    </>
  );
}
