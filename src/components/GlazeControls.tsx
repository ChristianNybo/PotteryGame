import { CATALOG } from '../glaze/catalog';
import { MAX_DIPS, outlookOf, type Outlook } from '../glaze/layers';
import { strings } from '../i18n/en';
import { useGameStore } from '../state/gameStore';
import { useViewStore } from '../state/viewStore';
import { GLAZES } from '../types';

const WARNINGS: Outlook[] = ['covers-foot', 'sticks', 'may-stick', 'patchy'];

/** Choice of glaze, and what to expect from the layers so far. */
export function GlazeControls() {
  const piece = useGameStore((state) => state.shelf.find(({ id }) => id === state.selectedPiece));
  const glaze = useGameStore((state) => state.glaze);
  const dipping = useViewStore((state) => state.dipping);
  const { setGlaze, wipeFoot, washOff, setView } = useGameStore.getState();
  if (!piece) return null;
  const outlook = outlookOf(piece);
  const hasGlaze = piece.dips.length > 0;

  return (
    <>
      {dipping ? (
        <p className={`chip font-bold tabular-nums ${dipping.coat === 'good' ? 'text-green-900' : 'text-amber-900'}`}>
          {strings.covered(dipping.covered)} · {strings.coats[dipping.coat]}
        </p>
      ) : (
        <p className={`chip ${WARNINGS.includes(outlook) ? 'font-semibold text-red-900' : ''}`}>
          {strings.outlooks[outlook]}
          {piece.dips.length >= MAX_DIPS && ` ${strings.mostDips}`}
        </p>
      )}
      <div className="card">
        <div className="swatches flex gap-1.5">
          {GLAZES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={glaze === id}
              aria-label={strings.glazes[id]}
              onClick={() => setGlaze(id)}
              className="choice gap-1 !text-xs"
            >
              <span className="size-6 rounded-full border border-stone-400" style={{ background: CATALOG[id].fired }} />
              <span>{strings.glazes[id]}</span>
            </button>
          ))}
        </div>
        <div className="buttons flex gap-2">
          {hasGlaze && (
            <button type="button" onClick={() => washOff(piece.id)} className="secondary">
              {strings.washOff}
            </button>
          )}
          {hasGlaze && !piece.isFootWiped && (
            <button type="button" onClick={() => wipeFoot(piece.id)} className="secondary">
              {strings.wipeFoot}
            </button>
          )}
          <button type="button" onClick={() => setView('shelf')} className="primary">
            {strings.done}
          </button>
        </div>
      </div>
    </>
  );
}
