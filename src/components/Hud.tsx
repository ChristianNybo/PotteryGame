import { useEffect, useRef, useState } from 'react';
import { strings } from '../i18n/en';
import { sfx } from '../services/sfx';
import { shelfSpace } from '../economy/shop';
import { spendable, useGameStore } from '../state/gameStore';
import { useViewStore } from '../state/viewStore';
import type { View } from '../types';
import { CastingControls } from './CastingControls';
import { GlazeControls } from './GlazeControls';
import { BackIcon, ClayIcon, MoonIcon, ShelfIcon } from './icons';
import { KilnControls } from './KilnControls';
import { NewClayPanel } from './NewClayPanel';
import { NewsPanel } from './NewsPanel';
import { OpeningControls } from './OpeningControls';
import { ShelfControls } from './ShelfControls';
import { WheelControls } from './WheelControls';

/** The same condition as in index.css, where the buttons move to the sides. */
const SIDEWAYS = '(orientation: landscape) and (max-height: 560px)';
/** When the screen is darkest, see the `night` animation. */
const MIDNIGHT_MS = 650;

const CONTROLS: Record<View, () => React.ReactNode> = {
  wheel: WheelControls,
  shelf: ShelfControls,
  glaze: GlazeControls,
  kiln: KilnControls,
  opening: OpeningControls,
  casting: CastingControls,
};

export function Hud() {
  const view = useGameStore((state) => state.view);
  const setView = useGameStore((state) => state.setView);
  const count = useGameStore((state) => state.shelf.length);
  const space = useGameStore((state) => shelfSpace(state.owned));
  const day = useGameStore((state) => state.day);
  const money = useGameStore(spendable);
  const news = useGameStore((state) => state.news);
  const closeNews = useGameStore((state) => state.closeNews);
  const setInsets = useViewStore((state) => state.setInsets);
  const [isChoosingClay, setIsChoosingClay] = useState(false);
  const [isNight, setIsNight] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);

  // Tells the camera how much room the buttons take.
  useEffect(() => {
    const sideways = window.matchMedia(SIDEWAYS);
    const report = () =>
      setInsets(
        sideways.matches
          ? {
              // The shelf is wide, so its buttons stand in a row above it.
              top: view === 'shelf' ? top.current!.offsetHeight : 0,
              bottom: 0,
              left: view === 'shelf' ? 0 : top.current!.offsetWidth,
              right: bottom.current!.offsetWidth,
            }
          : { top: top.current!.offsetHeight, bottom: bottom.current!.offsetHeight, left: 0, right: 0 },
      );
    const observer = new ResizeObserver(report);
    observer.observe(top.current!);
    observer.observe(bottom.current!);
    sideways.addEventListener('change', report);
    return () => {
      observer.disconnect();
      sideways.removeEventListener('change', report);
    };
  }, [setInsets, view]);

  // The day changes while the screen is dark.
  useEffect(() => {
    if (!isNight) return;
    sfx.night();
    const timer = window.setTimeout(() => useGameStore.getState().endDay(), MIDNIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [isNight]);

  const Controls = CONTROLS[view];
  const technique = useGameStore((state) => state.technique);
  return (
    <div className="hud" data-view={view}>
      <div ref={top} className="hud-top">
        {view === 'wheel' && (
          <button type="button" onClick={() => setIsChoosingClay(true)} className="pill">
            <ClayIcon />
            {strings.clay}
          </button>
        )}
        {view === 'shelf' && (
          <button type="button" onClick={() => setView('wheel')} className="pill">
            <BackIcon />
            {strings.backTo[technique]}
          </button>
        )}
        {(view === 'kiln' || view === 'casting') && (
          <button type="button" onClick={() => setView('shelf')} className="pill">
            <BackIcon />
            {strings.backToShelf}
          </button>
        )}
        <p className="status mx-auto">
          <span className="font-bold">{strings.coins(money)}</span>
          <span>{strings.day(day)}</span>
        </p>
        {view === 'wheel' && (
          <button type="button" onClick={() => setView('shelf')} className="pill tabular-nums">
            <ShelfIcon />
            {strings.shelf(count, space)}
          </button>
        )}
        {(view === 'shelf' || view === 'kiln') && (
          <button type="button" onClick={() => setIsNight(true)} className="pill">
            <MoonIcon />
            {strings.endDay}
          </button>
        )}
      </div>
      <div ref={bottom} className="hud-bottom">
        <Controls />
      </div>
      {isChoosingClay && <NewClayPanel onClose={() => setIsChoosingClay(false)} />}
      {news && view === 'shelf' && !isNight && <NewsPanel day={day} news={news} onClose={closeNews} />}
      {isNight && <div className="night" onAnimationEnd={() => setIsNight(false)} />}
    </div>
  );
}
