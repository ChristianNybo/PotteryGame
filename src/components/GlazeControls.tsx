import { CATALOG } from '../glaze/catalog';
import { MAX_DIPS, outlookOf, type Outlook } from '../glaze/layers';
import { strings } from '../i18n/en';
import { isGlazed, useGameStore } from '../state/gameStore';
import { useViewStore } from '../state/viewStore';
import { glazesOf } from '../economy/shop';
import { BRUSHES, MOST_NUMBERS, numbersIn, type BrushSize } from '../glaze/strokes';

const WARNINGS: Outlook[] = ['covers-foot', 'sticks', 'may-stick', 'patchy'];

/** Choice of glaze, and what to expect from the layers so far. */
export function GlazeControls() {
  const piece = useGameStore((state) => state.shelf.find(({ id }) => id === state.selectedPiece));
  const glaze = useGameStore((state) => state.glaze);
  const dipping = useViewStore((state) => state.dipping);
  const owned = useGameStore((state) => state.owned);
  const isBrushing = useGameStore((state) => state.glazing === 'brush');
  const brush = useViewStore((state) => state.brush);
  const isSpinning = useViewStore((state) => state.isSpinning);
  const { setGlaze, setGlazing, wipeFoot, washOff, undoStroke, setView } = useGameStore.getState();
  if (!piece) return null;
  const outlook = outlookOf(piece);
  const hasGlaze = isGlazed(piece);
  const isOutOfPaint = numbersIn(piece.strokes) >= MOST_NUMBERS;

  return (
    <>
      {isBrushing ? (
        <p className="chip">{isOutOfPaint ? strings.mostPaint : strings.brushHint}</p>
      ) : dipping ? (
        <p className={`chip font-bold tabular-nums ${dipping.coat === 'good' ? 'text-green-900' : 'text-amber-900'}`}>
          {strings.covered(dipping.covered)} · {strings.coats[dipping.coat]}
        </p>
      ) : (
        <p className={`chip ${WARNINGS.includes(outlook) ? 'font-semibold text-red-900' : ''}`}>
          {strings.outlooks[outlook]}
          {piece.dips.length >= MAX_DIPS && ` ${strings.mostDips}`}
        </p>
      )}
      <div className="card !gap-2.5 !p-3">
        {owned.includes('brush') && (
          <div className="flex gap-1.5">
            {(['dip', 'brush'] as const).map((way) => (
              <button key={way} type="button" aria-pressed={isBrushing === (way === 'brush')} onClick={() => setGlazing(way)} className="choice !min-h-11">
                {strings.glazing[way]}
              </button>
            ))}
          </div>
        )}
        <div className="swatches flex gap-1.5">
          {glazesOf(owned).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={glaze === id}
              aria-label={strings.glazes[id]}
              onClick={() => setGlaze(id)}
              className="choice gap-1 !text-xs"
            >
              <span className="size-6 rounded-full border border-stone-400" style={{ background: CATALOG[id].fired }} />
              {glazesOf(owned).length <= 5 && <span>{strings.glazes[id]}</span>}
            </button>
          ))}
        </div>
        {isBrushing && (
          <div className="flex gap-1.5">
            {(Object.keys(BRUSHES) as BrushSize[]).map((size) => (
              <button key={size} type="button" aria-pressed={brush === size} onClick={() => useViewStore.setState({ brush: size })} className="choice !min-h-11">
                {strings.brushes[size]}
              </button>
            ))}
            <button type="button" aria-pressed={isSpinning} onClick={() => useViewStore.setState({ isSpinning: !isSpinning })} className="choice !min-h-11">
              {strings.spin}
            </button>
          </div>
        )}
        <div className="buttons flex gap-2">
          {hasGlaze && (
            <button type="button" onClick={() => washOff(piece.id)} className="secondary">
              {strings.washOff}
            </button>
          )}
          {isBrushing && piece.strokes.length > 0 && (
            <button type="button" onClick={() => undoStroke(piece.id)} className="secondary">
              {strings.undo}
            </button>
          )}
          {!isBrushing && piece.dips.length > 0 && !piece.isFootWiped && (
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
