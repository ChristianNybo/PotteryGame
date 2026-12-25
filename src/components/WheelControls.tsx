import { measure } from '../clay/measure';
import { BAG } from '../economy/prices';
import { strings } from '../i18n/en';
import { THICKNESS_COLORS } from '../scene/potGeometry';
import { sfx } from '../services/sfx';
import { shelfSpace } from '../economy/shop';
import { spendable, useGameStore } from '../state/gameStore';
import { useViewStore } from '../state/viewStore';
import type { Technique, Tool } from '../types';
import { CutawayIcon, OutIcon, PinchIcon, PressIcon, ShapeIcon, SmoothIcon, SpinIcon } from './icons';

const TOOLS: Record<Technique, [Tool, () => React.JSX.Element][]> = {
  wheel: [
    ['shape', ShapeIcon],
    ['smooth', SmoothIcon],
  ],
  hand: [
    ['pinch', PinchIcon],
    ['out', OutIcon],
    ['press', PressIcon],
    ['smooth', SmoothIcon],
  ],
};

/** One line about the pot: what is wrong, what to do, or how big it is. */
function Status() {
  const clay = useGameStore((state) => state.clay);
  const isShaped = useGameStore((state) => state.isShaped);
  const warning = useGameStore((state) => state.warning);
  const tool = useGameStore((state) => state.tool);
  if (warning) {
    return (
      <p role="status" className="chip bg-orange-700 font-bold text-white">
        {strings.warnings[warning]}
      </p>
    );
  }
  const isHand = clay?.sides !== undefined;
  if (tool === 'smooth' && !isHand) return <p className="chip">{strings.smoothHint}</p>;
  if (!isShaped || !clay) return <p className="chip">{isHand ? strings.handHints[tool] : strings.hint}</p>;
  const { height, width, thinnest } = measure(clay);
  return (
    <p className="chip tabular-nums">
      {strings.size(height, width)}
      <span className="block text-sm text-stone-600">{strings.wall(thinnest)}</span>
    </p>
  );
}

function Legend() {
  return (
    <p className="chip flex gap-3 text-sm">
      {(['thin', 'even', 'thick'] as const).map((kind) => (
        <span key={kind} className="flex items-center gap-1.5">
          <span className="size-3.5 rounded-full border border-stone-400" style={{ background: THICKNESS_COLORS[kind] }} />
          {strings.legend[kind]}
        </span>
      ))}
    </p>
  );
}

/** Shown when the bag is empty. */
function NoClay() {
  const canPay = useGameStore((state) => spendable(state) >= BAG.price);
  const buyClay = useGameStore((state) => state.buyClay);
  return (
    <div role="status" className="card">
      <p>{strings.noClay}</p>
      <button type="button" disabled={!canPay} onClick={() => buyClay() && sfx.slap()} className="primary">
        {strings.buyClay(BAG.clay, BAG.price)}
      </button>
    </div>
  );
}

export function WheelControls() {
  const hasClay = useGameStore((state) => state.clay !== null);
  const technique = useGameStore((state) => state.technique);
  const isSpinning = useViewStore((state) => state.isSpinning);
  const isHand = technique === 'hand';
  const tool = useGameStore((state) => state.tool);
  const setTool = useGameStore((state) => state.setTool);
  const isCutaway = useGameStore((state) => state.isCutaway);
  const toggleCutaway = useGameStore((state) => state.toggleCutaway);
  const isShaped = useGameStore((state) => state.isShaped);
  const isFull = useGameStore((state) => state.shelf.length >= shelfSpace(state.owned));
  const collapse = useGameStore((state) => state.collapse);
  const claySize = useGameStore((state) => state.claySize);
  const startLump = useGameStore((state) => state.startLump);
  const keepPot = useGameStore((state) => state.keepPot);

  if (!hasClay) return <NoClay />;
  if (collapse) {
    return (
      <div role="status" className="card">
        <p className="text-lg font-bold">{strings.collapsed}</p>
        <p className="text-stone-700">{strings.collapses[collapse]}</p>
        <button
          type="button"
          onClick={() => {
            startLump(claySize);
            sfx.slap();
          }}
          className="primary"
        >
          {strings.startAgain}
        </button>
      </div>
    );
  }

  return (
    <>
      {isCutaway && <Legend />}
      <Status />
      <div className={`toolbar ${isHand ? 'hand' : ''}`}>
        {TOOLS[technique].map(([id, Icon]) => (
          <button key={id} type="button" aria-pressed={tool === id} onClick={() => setTool(id)} className="tool">
            <Icon />
            {strings.tools[id]}
          </button>
        ))}
        {isHand && (
          <button type="button" aria-pressed={isSpinning} onClick={() => useViewStore.setState({ isSpinning: !isSpinning })} className="tool">
            <SpinIcon />
            {strings.spin}
          </button>
        )}
        <button type="button" aria-pressed={isCutaway} onClick={toggleCutaway} className="tool">
          <CutawayIcon />
          {isHand ? strings.thickness : strings.cutaway}
        </button>
        <button
          type="button"
          disabled={!isShaped || isFull}
          onClick={() => {
            if (keepPot()) sfx.keep();
          }}
          className="primary"
        >
          {isFull ? strings.shelfFull : strings.keep}
        </button>
      </div>
    </>
  );
}
