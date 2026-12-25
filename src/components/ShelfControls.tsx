import { useState } from 'react';
import { crackRisk, isSoft, nightsLeft } from '../clay/drying';
import { measure, nameShape } from '../clay/measure';
import { KILN_SPACE, kilnCost, priceOf } from '../economy/prices';
import { strings } from '../i18n/en';
import { sfx } from '../services/sfx';
import { canFire, canSell, kilnLoad, useGameStore } from '../state/gameStore';
import { DRYING_METHODS, type Piece } from '../types';

const RISK_COLORS = { safe: 'text-green-800', risky: 'text-amber-800', likely: 'text-red-800' };

function stageName(piece: Piece): string {
  const { stage, moisture, damage, dips } = piece;
  const { stages } = strings;
  if (damage?.kind === 'crack') return stages.cracked;
  if (stage === 'finished') return stages.finished;
  if (stage === 'bisque') return dips.length > 0 ? stages.glazed : stages.bisque;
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

/** Books a place in tonight's kiln, and says what it costs or why it is not possible. */
function KilnButton({ piece, isMain }: { piece: Piece; isMain: boolean }) {
  const shelf = useGameStore((state) => state.shelf);
  const money = useGameStore((state) => state.money);
  const toggleKiln = useGameStore((state) => state.toggleKiln);
  if (piece.isInKiln) {
    return (
      <button type="button" onClick={() => toggleKiln(piece.id)} className="secondary">
        {strings.inKiln}
      </button>
    );
  }
  const after = kilnCost([...shelf.filter(({ id }) => id !== piece.id), { ...piece, isInKiln: true }]);
  const isFull = kilnLoad(shelf) >= KILN_SPACE;
  const isExpensive = after > money;
  const note = isFull ? strings.kilnFull : isExpensive ? strings.tooExpensive : strings.fee(after - kilnCost(shelf));
  return (
    <button
      type="button"
      disabled={isFull || isExpensive}
      onClick={() => toggleKiln(piece.id)}
      className={isMain ? 'primary' : 'secondary'}
    >
      {piece.stage === 'raw' ? strings.bisqueFire : strings.glazeFire}
      <span className="block text-sm font-normal">{note}</span>
    </button>
  );
}

function PriceTag({ piece }: { piece: Piece }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm tabular-nums">
      {priceOf(piece).lines.map(({ reason, amount }) => (
        <li key={reason} className={amount < 0 ? 'text-red-800' : ''}>
          {strings.reasons[reason]} {reason === 'size' ? amount : amount < 0 ? `−${-amount}` : `+${amount}`}
        </li>
      ))}
    </ul>
  );
}

function PieceCard({ piece }: { piece: Piece }) {
  const { reshapePiece, discardPiece, startGlazing, sellPiece } = useGameStore.getState();
  const [isAsking, setIsAsking] = useState(false);
  const { id, clay, stage, moisture, damage, dips, isInKiln } = piece;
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
      {canSell(piece) && <PriceTag piece={piece} />}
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
          <button type="button" onClick={() => startGlazing(id)} className={dips.length > 0 ? 'secondary' : 'primary'}>
            {dips.length > 0 ? strings.changeGlaze : strings.glaze}
          </button>
        )}
        {canFire(piece) && <KilnButton piece={piece} isMain={moisture === 0} />}
        {canSell(piece) && dips.length === 0 && (
          <button type="button" onClick={() => sellPiece(id) > 0 && sfx.sell()} className="secondary">
            {strings.sell(priceOf(piece).total)}
          </button>
        )}
        {stage === 'finished' && (
          <button type="button" onClick={() => sellPiece(id) > 0 && sfx.sell()} className="primary">
            {strings.sell(priceOf(piece).total)}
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
  const load = kilnLoad(shelf);
  return (
    <>
      {load > 0 && <p className="chip font-semibold tabular-nums">{strings.kilnTonight(load, KILN_SPACE, kilnCost(shelf))}</p>}
      {piece ? (
        <PieceCard key={piece.id} piece={piece} />
      ) : (
        <p className="chip">{shelf.length === 0 ? strings.emptyShelf : strings.chooseHint}</p>
      )}
    </>
  );
}
