import { useEffect, useEffectEvent, useState, type PointerEvent } from 'react';
import { STARS } from '../../shared/game/config';
import type { Item } from '../../shared/game/types';
import { AboutAvatars } from '../components/AboutAvatars';
import { starsAt } from '../game/drag';
import { useI18n } from '../i18n/context';
import { rate } from '../server/actions';
import { shownText, whoColor, whoName } from '../store/select';
import { useGame } from '../store/store';
import { SuggestButton } from './SuggestButton';

/** Less is a tap that shook. */
const GRIP = 6;

const looks = (stars: number) => '⭐'.repeat(stars) || '🥱';

interface Props {
  /** What this rater may rate. */
  list: readonly Item[];
  given: ReadonlyMap<string, number>;
}

/** The predictions one at a time: dragged aside, by the buttons, or by the keys 0 to 3. */
export function RateDeck({ list, given }: Props) {
  const s = useGame();
  const { t } = useI18n();
  /** Rated here, in order: the way back. */
  const [past, setPast] = useState<readonly string[]>([]);
  const [again, setAgain] = useState<string | null>(null);
  const [gone, setGone] = useState<{ item: Item; stars: number } | null>(null);
  const [drag, setDrag] = useState<{ from: number; x: number } | null>(null);

  const waiting = list.filter((i) => !given.has(i.id));
  const current = list.find((i) => i.id === again) ?? waiting[0];
  const under = waiting.filter((i) => i !== current).slice(0, 2);
  const pulled = drag && starsAt(drag.x);

  const vote = (stars: number) => {
    if (!current) return;
    if ('vibrate' in navigator) navigator.vibrate(12);
    setGone({ item: current, stars });
    setPast([...past.filter((id) => id !== current.id), current.id]);
    setAgain(null);
    void rate(current.id, stars);
  };
  const back = () => {
    setAgain(past.at(-1) ?? null);
    setPast(past.slice(0, -1));
    setGone(null);
  };
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const typing = e.target instanceof Element && e.target.closest('input, textarea, dialog');
    if (typing || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey)
      return;
    const stars = STARS.find((k) => String(k) === e.key);
    if (stars !== undefined) vote(stars);
    if (e.key === 'Backspace' && past.length) back();
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  const drop = (e: PointerEvent) => {
    if (e.type === 'pointerup' && pulled !== null) vote(pulled);
    setDrag(null);
  };
  const face = (item: Item) => (
    <>
      <span className="about">
        <AboutAvatars item={item} />
      </span>
      <span className="who">{whoName(item, t)}</span>
      <bdi className="words">{shownText(item, t)}</bdi>
    </>
  );
  return (
    <div id="deck">
      <div className="deck">
        {gone && (
          <div
            key={`gone ${gone.item.id}`}
            className={`pcard gone${gone.stars ? '' : ' dull'}`}
            style={{ '--c': whoColor(s, gone.item) }}
            aria-hidden="true"
          >
            <span className="verdict">{looks(gone.stars)}</span>
            {face(gone.item)}
          </div>
        )}
        {current ? (
          <div
            key={current.id}
            className={`pcard top${drag ? ' drag' : ''}`}
            style={{ '--c': whoColor(s, current), '--pull': drag?.x ?? 0 }}
            data-item={current.id}
            onPointerDown={(e) => {
              if (e.button === 0) setDrag({ from: e.clientX, x: 0 });
            }}
            onPointerMove={(e) => {
              if (!drag) return;
              const x = e.clientX - drag.from;
              // Only now: a tap on the button inside stays the button's.
              if (Math.abs(x) > GRIP) e.currentTarget.setPointerCapture(e.pointerId);
              setDrag({ ...drag, x });
            }}
            onPointerUp={drop}
            onPointerCancel={drop}
          >
            <span className="verdict" aria-hidden="true">
              {pulled !== null && looks(pulled)}
            </span>
            {face(current)}
            <SuggestButton item={current} />
          </div>
        ) : (
          <div className="pcard top all">
            <span className="words">{t.rateDone}</span>
            <span className="muted">{t.rateDoneNote}</span>
          </div>
        )}
        {under.map((i) => (
          <div key={i.id} className="pcard under" style={{ '--c': whoColor(s, i) }} />
        ))}
      </div>
      <div className="vote">
        {STARS.map((k) => (
          <button
            key={k}
            type="button"
            className={`ghost${(pulled ?? (current && given.get(current.id))) === k ? ' on' : ''}`}
            data-vote={k}
            disabled={!current}
            onClick={() => vote(k)}
          >
            {looks(k)}
            <small>{t.levels[k]}</small>
          </button>
        ))}
      </div>
      {past.length > 0 && (
        <button type="button" className="ghost" data-act="rate-back" onClick={back}>
          {t.rateBack}
        </button>
      )}
    </div>
  );
}
