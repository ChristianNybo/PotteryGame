import { Hud } from './components/Hud';
import { Scene } from './scene/Scene';

export function App() {
  return (
    <main className="app-shell" onContextMenu={(event) => event.preventDefault()}>
      <Scene />
      <Hud />
    </main>
  );
}
