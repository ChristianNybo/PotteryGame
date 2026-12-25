import { useEffect, useRef, useState } from 'react';
import { strings } from '../i18n/en';
import { SHELF_SPACE, useGameStore } from '../state/gameStore';
import { useViewStore } from '../state/viewStore';
import { BackIcon, ClayIcon, ShelfIcon } from './icons';
import { NewClayPanel } from './NewClayPanel';
import { ShelfControls } from './ShelfControls';
import { WheelControls } from './WheelControls';

/** The same condition as in index.css, where the buttons move to the sides. */
const SIDEWAYS = '(orientation: landscape) and (max-height: 560px)';

export function Hud() {
  const view = useGameStore((state) => state.view);
  const setView = useGameStore((state) => state.setView);
  const count = useGameStore((state) => state.shelf.length);
  const setInsets = useViewStore((state) => state.setInsets);
  const [isChoosingClay, setIsChoosingClay] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);

  // Tells the camera how much room the buttons take.
  useEffect(() => {
    const sideways = window.matchMedia(SIDEWAYS);
    const report = () =>
      setInsets(
        sideways.matches
          ? // The back button only covers bare wall above the shelf.
            { top: 0, bottom: 0, left: view === 'shelf' ? 0 : top.current!.offsetWidth, right: bottom.current!.offsetWidth }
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

  return (
    <div className="hud">
      <div ref={top} className="hud-top">
        {view === 'wheel' ? (
          <>
            <button type="button" onClick={() => setIsChoosingClay(true)} className="pill">
              <ClayIcon />
              {strings.newClay}
            </button>
            <button type="button" onClick={() => setView('shelf')} className="pill tabular-nums">
              <ShelfIcon />
              {strings.shelf(count, SHELF_SPACE)}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setView('wheel')} className="pill">
            <BackIcon />
            {strings.backToWheel}
          </button>
        )}
      </div>
      <div ref={bottom} className="hud-bottom">
        {view === 'wheel' ? <WheelControls /> : <ShelfControls />}
      </div>
      {isChoosingClay && <NewClayPanel onClose={() => setIsChoosingClay(false)} />}
    </div>
  );
}
