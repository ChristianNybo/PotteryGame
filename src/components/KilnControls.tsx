import { nameShape } from '../clay/measure';
import type { Firing } from '../economy/night';
import { outlookOf } from '../glaze/layers';
import { strings } from '../i18n/en';
import { useGameStore } from '../state/gameStore';

type Result = keyof typeof strings.results;

function resultOf({ after }: Firing): Result {
  if (!after) return 'burst';
  if (after.stage === 'bisque') return 'bisque';
  if (after.damage) return 'stuck';
  const outlook = outlookOf(after);
  if (outlook === 'patchy') return 'patchy';
  return outlook === 'good' ? 'good' : 'runs';
}

/** Says how the firing went, once the colours have had time to appear. */
export function KilnControls() {
  const firings = useGameStore((state) => state.firings);
  const nextFiring = useGameStore((state) => state.nextFiring);
  const [firing] = firings;
  if (!firing) return null;
  const { title, text } = strings.results[resultOf(firing)];
  return (
    <div key={firing.before.id} role="status" className="card">
      <p className="text-sm text-stone-600">{strings.kilnOpened(firings.length)}</p>
      <div className="appear">
        <p className="text-lg font-bold">
          {strings.shapes[nameShape(firing.before.clay)]}: {title}
        </p>
        <p className="text-stone-700">{text}</p>
      </div>
      <div className="buttons flex">
        <button type="button" onClick={nextFiring} className="primary">
          {firings.length > 1 ? strings.next : strings.toShelf}
        </button>
      </div>
    </div>
  );
}
