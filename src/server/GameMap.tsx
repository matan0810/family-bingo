import { useEffect, useRef, useState } from 'react';
import type { GroupSummary } from '../../shared/view';
import { isCalm } from '../hooks/calm';
import { useI18n } from '../i18n/context';
import { open } from '../router/route';
import { enter } from './account';
import { GameCard } from './GameCard';
import { RoadMap } from './RoadMap';

/** As long as styles/groups.css takes to drive from stop to stop. */
const DRIVE_MS = 500;
/** What grows by the road, a stop each. */
const SCENES = ['🌲⛺🌳', '🌵☀️🐪', '🌾🐄🌻', '⛰️🦅🌲'];

/** My games as stops on a road trip, and where to next. */
export function GameMap({ groups }: { groups: readonly GroupSummary[] }) {
  const { t } = useI18n();
  const [at, setAt] = useState(0);
  /** The car on its way: a second tap meanwhile does nothing. */
  const way = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(way.current), []);
  /** The car drives there first, if it is elsewhere. */
  const drive = (stop: number, then: () => void) => {
    if (way.current !== undefined) return;
    setAt(stop);
    if (stop === at || isCalm()) return then();
    way.current = setTimeout(() => {
      way.current = undefined;
      then();
    }, DRIVE_MS);
  };
  const scene = (k: number) => (
    <span className="scene" aria-hidden="true">
      {SCENES[k % SCENES.length]}
    </span>
  );
  const next = groups.length;
  return (
    <RoadMap at={at} count={next}>
      {groups.map((g, k) => (
        <div key={g.id} className="stop">
          <GameCard group={g} onNear={() => setAt(k)} onEnter={() => drive(k, () => enter(g.id))} />
          {scene(k)}
        </div>
      ))}
      <div className="stop">
        <button
          type="button"
          className="next-stop"
          data-act="new-group"
          onPointerEnter={(e) => e.pointerType === 'mouse' && setAt(next)}
          onFocus={() => setAt(next)}
          onClick={() => drive(next, () => open('new'))}
        >
          <span className="pin" aria-hidden="true">
            +
          </span>
          <span className="sign">
            <span className="where">{t.game.whereTo}</span>
            <b>+ {t.group.create}</b>
            <span className="muted">{t.group.createWhat}</span>
          </span>
        </button>
        {scene(next)}
      </div>
    </RoadMap>
  );
}
