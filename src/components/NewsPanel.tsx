import { measure, nameShape } from '../clay/measure';
import { strings } from '../i18n/en';
import type { News } from '../state/gameStore';
import type { Piece } from '../types';
import { Panel } from './Panel';

const nameOf = ({ clay }: Piece) => strings.shapes[nameShape(clay)];

/** What happened on the shelf during the night. */
export function NewsPanel({ day, news, onClose }: { day: number; news: News; onClose: () => void }) {
  return (
    <Panel title={strings.morning(day)} closeLabel={strings.close} onClose={onClose}>
      <ul className="flex flex-col gap-2 px-1">
        {news.cracked.map(({ piece, method }) => (
          <li key={piece.id} className="font-semibold text-red-800">
            {strings.crackedNews(nameOf(piece), method, measure(piece.clay).evenness)}
          </li>
        ))}
        {news.dried.map((piece) => (
          <li key={piece.id}>{strings.driedNews(nameOf(piece))}</li>
        ))}
        {news.hasFoundClay && <li>{strings.foundClay}</li>}
      </ul>
      <div className="flex">
        <button type="button" onClick={onClose} className="primary">
          {strings.goodMorning}
        </button>
      </div>
    </Panel>
  );
}
