import { nameShape } from '../clay/measure';
import { costOf } from '../economy/prices';
import { strings } from '../i18n/en';
import { crowding, levelMood, warningsFor } from '../kiln/heat';
import { addShelf, inKiln, isLoaded, levelCount, onLevel, programFor, shortestPosts, spareHeight, type Loaded } from '../kiln/loading';
import { canFire, currentKiln, useGameStore } from '../state/gameStore';
import { PROGRAMS, type Clay } from '../types';

/** The outline of a pot, to choose it by. */
function Outline({ clay }: { clay: Clay }) {
  let bottom = 0;
  const side = clay.radius.map((radius, i) => {
    bottom += clay.height[i]!;
    return [radius, -bottom] as const;
  });
  const wide = Math.max(...clay.radius);
  const size = Math.max(wide * 2, bottom);
  const points = [[clay.radius[0]!, 0] as const, ...side];
  const path = [...points, ...points.map(([x, y]) => [-x, y] as const).reverse()].map((point) => point.join(',')).join(' ');
  return (
    <svg viewBox={`${-size / 2} ${-size} ${size} ${size}`} className="size-9" aria-hidden>
      <polygon points={path} fill="#b9714a" />
    </svg>
  );
}

function LoadedPiece({ piece }: { piece: Loaded }) {
  const shelf = useGameStore((state) => state.shelf);
  const kiln = useGameStore(currentKiln);
  const unloadPiece = useGameStore((state) => state.unloadPiece);
  const warnings = warningsFor(kiln, shelf, piece);
  return (
    <div className="loaded flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="font-bold">{strings.shapes[nameShape(piece.clay)]}</p>
        {warnings.length === 0 ? (
          <p className="text-sm text-green-900">{strings.goodPlace}</p>
        ) : (
          warnings.map((warning) => (
            <p key={warning} className="text-sm font-semibold text-red-900">
              {strings.kilnWarnings[warning]}
            </p>
          ))
        )}
      </div>
      <button type="button" onClick={() => unloadPiece(piece.id)} className="secondary !min-h-12 !flex-none">
        {strings.takeOut}
      </button>
    </div>
  );
}

/** Pieces that can be put on the chosen shelf. */
function Waiting({ level }: { level: number }) {
  const shelf = useGameStore((state) => state.shelf);
  const program = useGameStore((state) => currentKiln(state).program);
  const loadPiece = useGameStore((state) => state.loadPiece);
  const waiting = shelf.filter((piece) => canFire(piece) && !piece.place && programFor(piece) === program);
  if (waiting.length === 0) return <p className="text-sm text-stone-600">{strings.noneWaiting[program]}</p>;
  return (
    <div>
      <p className="mb-1 text-sm font-semibold">{strings.waiting}</p>
      <div className="waiting">
        {waiting.map(({ id, clay }) => (
          <button key={id} type="button" onClick={() => loadPiece(id, level)} className="choice !flex-none px-2.5 !text-xs">
            <Outline clay={clay} />
            {strings.shapes[nameShape(clay)]}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Length of the posts that carry the shelf above, or a way to take an empty top shelf out. */
function ShelfRow({ level }: { level: number }) {
  const shelf = useGameStore((state) => state.shelf);
  const kiln = useGameStore(currentKiln);
  const { changePosts, removeKilnShelf } = useGameStore.getState();
  const height = kiln.posts[level];
  if (height === undefined) {
    if (level === 0 || onLevel(shelf, kiln, level).length > 0) return null;
    return (
      <button type="button" onClick={removeKilnShelf} className="secondary !min-h-11 !flex-none">
        {strings.removeShelf}
      </button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <span className="flex-1 text-sm font-semibold tabular-nums">{strings.posts(height)}</span>
      <button
        type="button"
        aria-label={strings.shorterPosts}
        disabled={height <= shortestPosts(shelf, kiln, level)}
        onClick={() => changePosts(level, -1)}
        className="secondary !min-h-11 !flex-none px-5 text-xl"
      >
        −
      </button>
      <button
        type="button"
        aria-label={strings.longerPosts}
        disabled={spareHeight(kiln, shelf) < 1}
        onClick={() => changePosts(level, 1)}
        className="secondary !min-h-11 !flex-none px-5 text-xl"
      >
        +
      </button>
    </div>
  );
}

/** Everything about tonight's firing: the program, the shelves and where each piece stands. */
export function KilnControls() {
  const shelf = useGameStore((state) => state.shelf);
  const kiln = useGameStore(currentKiln);
  const level = useGameStore((state) => state.level);
  const refusal = useGameStore((state) => state.refusal);
  const selected = useGameStore((state) => state.shelf.find(({ id }) => id === state.selectedPiece));
  const kilns = useGameStore((state) => state.kilns);
  const { chooseKiln, setProgram, setLevel, addKilnShelf } = useGameStore.getState();
  const load = inKiln(shelf, kiln).length;
  const problems = inKiln(shelf, kiln).filter((piece) => warningsFor(kiln, shelf, piece).length > 0).length;
  const isCrowded = level !== null && kiln.program === 'glaze' && crowding(kiln, shelf, level) > 0.35;

  return (
    <>
      <p role="status" className={`chip ${refusal ? 'font-semibold text-red-900' : 'font-semibold tabular-nums'}`}>
        {refusal ? strings.refusals[refusal] : strings.kilnSummary(load, costOf(kiln.id, shelf), problems)}
      </p>
      <div className="card !gap-2.5 !p-3">
        {kilns.length > 1 && (
          <div className="flex gap-1.5">
            {kilns.map(({ id }) => (
              <button key={id} type="button" aria-pressed={id === kiln.id} onClick={() => chooseKiln(id)} className="choice !min-h-11">
                {strings.kilnNames[id]}
              </button>
            ))}
          </div>
        )}
        <div className="programs flex gap-1.5">
          {PROGRAMS.map((program) => (
            <button
              key={program}
              type="button"
              aria-pressed={kiln.program === program}
              onClick={() => program !== kiln.program && setProgram(program)}
              className="choice !min-h-12"
            >
              {strings.programs[program].name}
              <span className="text-xs font-normal">{strings.programs[program].heat}</span>
            </button>
          ))}
        </div>
        <div className="levels flex flex-wrap gap-1.5">
          <button type="button" aria-pressed={level === null} onClick={() => setLevel(null)} className="choice !min-h-11">
            {strings.wholeKiln}
          </button>
          {Array.from({ length: levelCount(kiln) }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={level === i}
              aria-label={strings.level(i + 1)}
              onClick={() => setLevel(i)}
              className="choice !min-h-11 min-w-11"
            >
              {i + 1}
              <span className="text-xs font-normal">{strings.moods[levelMood(kiln, shelf, i)]}</span>
            </button>
          ))}
          <button type="button" disabled={!addShelf(kiln, shelf)} onClick={addKilnShelf} className="choice !min-h-11 disabled:text-stone-400">
            {strings.addShelf}
          </button>
        </div>
        {selected && isLoaded(selected) ? (
          <LoadedPiece piece={selected} />
        ) : level === null ? (
          <p className="text-sm text-stone-600">{strings.wholeKilnHint}</p>
        ) : (
          <>
            <Waiting level={level} />
            {isCrowded && <p className="text-sm font-semibold text-amber-900">{strings.crowded}</p>}
            <ShelfRow level={level} />
          </>
        )}
      </div>
    </>
  );
}
