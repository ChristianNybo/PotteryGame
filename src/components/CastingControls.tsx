import { useState } from 'react';
import { CASTS_A_DAY, castOf, judgeWall } from '../clay/casting';
import { volumeOf } from '../clay/clay';
import { nameShape } from '../clay/measure';
import { strings } from '../i18n/en';
import { sfx } from '../services/sfx';
import { castRefusal, useGameStore } from '../state/gameStore';
import { useViewStore } from '../state/viewStore';

const WALL_COLORS = { tears: 'text-red-800', thin: 'text-amber-900', good: 'text-green-900', thick: 'text-amber-900' };

/** One line about the casting: what to do, how thick the wall is, or why nothing can be cast. */
function Status() {
  const mould = useGameStore((state) => state.moulds.find(({ id }) => id === state.mouldId));
  const refusal = useGameStore(castRefusal);
  const { phase, thickness } = useViewStore((state) => state.casting);
  if (!mould) return <p className="chip">{strings.castRefusals.mould}</p>;
  if (phase === 'opened') return <p className="chip font-bold text-green-900">{strings.castDone(volumeOf(castOf(mould, thickness)))}</p>;
  if (phase === 'torn') return <p className="chip font-semibold text-red-800">{strings.castTorn}</p>;
  if (phase === 'empty') return <p className="chip">{refusal ? strings.castRefusals[refusal] : strings.pourHint}</p>;
  const wall = judgeWall(thickness);
  return (
    <p role="status" className={`chip font-bold tabular-nums ${WALL_COLORS[wall]}`}>
      {strings.castWall(thickness, strings.castWalls[wall])}
    </p>
  );
}

/** Choice of mould, and the next step of the casting. */
export function CastingControls() {
  const moulds = useGameStore((state) => state.moulds);
  const mouldId = useGameStore((state) => state.mouldId);
  const isRefused = useGameStore((state) => castRefusal(state) !== null);
  const { phase, thickness } = useViewStore((state) => state.casting);
  const [isAsking, setIsAsking] = useState(false);
  const { chooseMould, discardMould, openMould, setView } = useGameStore.getState();
  const { setCasting } = useViewStore.getState();
  const mould = moulds.find(({ id }) => id === mouldId);
  const isOpen = phase === 'opened' || phase === 'torn';
  const isBusy = !isOpen && phase !== 'empty';
  if (!mould) {
    return (
      <>
        <Status />
        <div className="card">
          <button type="button" onClick={() => setView('shelf')} className="primary">
            {strings.toShelf}
          </button>
        </div>
      </>
    );
  }
  if (isAsking) {
    return (
      <div className="card">
        <p className="font-semibold">{strings.discardMouldQuestion}</p>
        <div className="buttons flex gap-2">
          <button
            type="button"
            onClick={() => {
              discardMould(mould.id);
              setIsAsking(false);
            }}
            className="danger"
          >
            {strings.throwAway}
          </button>
          <button type="button" onClick={() => setIsAsking(false)} className="secondary">
            {strings.cancel}
          </button>
        </div>
      </div>
    );
  }
  return (
    <>
      <Status />
      <div className="card !gap-2.5 !p-3">
        {/* Changing the mould in the middle of a casting would lose it. */}
        <div className="grid grid-cols-3 gap-1.5">
          {moulds.map(({ id, clay, left, soaked }) => (
            <button key={id} type="button" aria-pressed={id === mouldId} disabled={isBusy} onClick={() => chooseMould(id)} className="choice disabled:opacity-50">
              {strings.shapes[nameShape(clay)]}
              <span className="text-xs font-normal tabular-nums">{strings.mouldLeft(left, soaked, CASTS_A_DAY)}</span>
            </button>
          ))}
        </div>
        <div className="buttons flex gap-2">
          {phase === 'empty' && (
            <button type="button" onClick={() => setIsAsking(true)} className="secondary">
              {strings.discardMould}
            </button>
          )}
          {(phase === 'setting' || phase === 'draining') && (
            <button type="button" disabled={phase === 'draining'} onClick={() => setCasting({ phase: 'draining', thickness })} className="primary">
              {strings.pourOut}
            </button>
          )}
          {phase === 'drained' && (
            <button
              type="button"
              onClick={() => {
                const isWhole = openMould(thickness);
                setCasting({ phase: isWhole ? 'opened' : 'torn', thickness });
                if (isWhole) sfx.keep();
                else sfx.collapse();
              }}
              className="primary"
            >
              {strings.openMould}
            </button>
          )}
          {isOpen && (
            <>
              <button type="button" onClick={() => setView('shelf')} className="secondary">
                {strings.toShelf}
              </button>
              {mould.left === 0 ? (
                <button type="button" onClick={() => discardMould(mould.id)} className="primary">
                  {strings.mouldWorn}
                </button>
              ) : (
                <button type="button" disabled={isRefused} onClick={() => setCasting({ phase: 'empty', thickness: 0 })} className="primary">
                  {strings.castAgain}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
