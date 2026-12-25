import { Canvas } from '@react-three/fiber';
import { useGameStore } from '../state/gameStore';
import { BrushStation } from './BrushStation';
import { CameraRig } from './CameraRig';
import { CastingBench } from './CastingBench';
import { CAMERA_FOV } from './framing';
import { GlazeStation } from './GlazeStation';
import { HandBench } from './HandBench';
import { KilnOpening } from './KilnOpening';
import { LoadingKiln } from './LoadingKiln';
import { Shelf } from './Shelf';
import { Studio } from './Studio';
import { Wheel } from './Wheel';

/** Phones get a lower pixel ratio to save battery and stay cool. */
const isSmallOrTouch = window.matchMedia('(pointer: coarse), (max-width: 640px)').matches;

export function Scene() {
  const selectPiece = useGameStore((state) => state.selectPiece);
  const isHand = useGameStore((state) => state.technique === 'hand');
  return (
    <div className="scene">
      <Canvas
        shadows="percentage"
        dpr={[1, isSmallOrTouch ? 1.75 : 2]}
        camera={{ fov: CAMERA_FOV, near: 5, far: 1500 }}
        onPointerMissed={() => ['shelf', 'kiln'].includes(useGameStore.getState().view) && selectPiece(null)}
      >
        <color attach="background" args={['#d9c7ae']} />
        <CameraRig />
        <Studio />
        {isHand ? <HandBench /> : <Wheel />}
        <Shelf />
        <GlazeStation />
        <BrushStation />
        <CastingBench />
        <LoadingKiln />
        <KilnOpening />
      </Canvas>
    </div>
  );
}
