import { useState } from 'react';
import { measure, nameShape } from '../clay/measure';
import { strings } from '../i18n/en';
import { useGameStore } from '../state/gameStore';
import type { Piece } from '../types';

function PieceCard({ id, clay }: Piece) {
  const reshapePiece = useGameStore((state) => state.reshapePiece);
  const recyclePiece = useGameStore((state) => state.recyclePiece);
  const [isAsking, setIsAsking] = useState(false);
  const { height, width, thinnest, evenness } = measure(clay);
  return (
    <div className="card">
      <div>
        <p className="text-lg font-bold">{strings.shapes[nameShape(clay)]}</p>
        <p className="tabular-nums">{strings.size(height, width)}</p>
        <p className="text-sm text-stone-600 tabular-nums">
          {strings.evenness[evenness]} · {strings.wall(thinnest)}
        </p>
      </div>
      {isAsking && <p className="font-semibold">{strings.recycleQuestion}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => (isAsking ? recyclePiece(id) : setIsAsking(true))}
          className={isAsking ? 'danger' : 'secondary'}
        >
          {strings.recycle}
        </button>
        <button type="button" onClick={() => (isAsking ? setIsAsking(false) : reshapePiece(id))} className={isAsking ? 'secondary' : 'primary'}>
          {isAsking ? strings.cancel : strings.reshape}
        </button>
      </div>
    </div>
  );
}

export function ShelfControls() {
  const shelf = useGameStore((state) => state.shelf);
  const selected = useGameStore((state) => state.selectedPiece);
  const piece = shelf.find(({ id }) => id === selected);
  if (piece) return <PieceCard key={piece.id} {...piece} />;
  return <p className="chip">{shelf.length === 0 ? strings.emptyShelf : strings.chooseHint}</p>;
}
