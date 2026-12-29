import { useEffect, useRef, useState, type ReactNode } from 'react';
import { isCalm } from '../hooks/calm';
import { useI18n } from '../i18n/context';
import { useWide } from './wide';

interface Props {
  /** The cover first. Each is drawn only while it is in sight. */
  pages: readonly ((bound: 'start' | 'end') => ReactNode)[];
  /** The page it is open at when it comes. */
  first: number;
  /** For a second page of the last spread, when there is none. */
  blank: (bound: 'start' | 'end') => ReactNode;
  /** The leather, seen round the pages. */
  leather: string;
  /** Beside the arrows. */
  children?: ReactNode;
}
/** How far a finger goes to turn a page. */
const SWIPE = 40;
const DOTS = 9;

/** A book that opens and turns: a page at a time on a phone, two side by side where there is room. */
export function Book({ pages, first, blank, leather, children }: Props) {
  const { t } = useI18n();
  const wide = useWide();
  const [place, setPlace] = useState(first);
  const [turn, setTurn] = useState<{ from: number; to: number } | null>(null);
  const finger = useRef<number | null>(null);
  // Side by side, the cover is alone and then an odd page faces the even one after it.
  const step = wide ? 2 : 1;
  const last = Math.ceil((pages.length - 1) / step) * step;
  const at = Math.min(Math.ceil(place / step) * step, last);
  const go = (by: number) => {
    const to = Math.min(last, Math.max(0, at + by * step));
    if (to === at) return;
    setPlace(to);
    setTurn(isCalm() ? null : { from: at, to });
  };

  const latest = useRef(go);
  useEffect(() => {
    latest.current = go;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      latest.current((e.key === 'ArrowLeft') === (t.dir === 'rtl') ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [t.dir]);

  const page = (k: number) => {
    const bound = k % 2 && wide ? 'end' : 'start';
    return (pages[k] ?? blank)(bound);
  };
  const [low, high] = turn
    ? [Math.min(turn.from, turn.to), Math.max(turn.from, turn.to)]
    : [at, at];
  const spreads = last / step + 1;
  const now = at / step;
  return (
    <>
      <div
        className="desk"
        onPointerDown={(e) => {
          finger.current = e.pointerType === 'mouse' ? null : e.clientX;
        }}
        onPointerUp={(e) => {
          const moved = finger.current === null ? 0 : e.clientX - finger.current;
          finger.current = null;
          if (Math.abs(moved) > SWIPE) go(moved > 0 === (t.dir === 'rtl') ? 1 : -1);
        }}
      >
        <div
          className="book"
          data-at={at}
          data-wide={wide}
          data-shut={at === 0}
          style={{ '--leather': leather }}
        >
          {wide && (
            <div className="slot" data-board={low > 0}>
              {low > 0 && page(low - 1)}
            </div>
          )}
          <div className="slot" data-board={high > 0}>
            {at === 0 && !turn ? (
              // The button under the book says the same, in words.
              <button
                type="button"
                aria-hidden="true"
                tabIndex={-1}
                data-act="cover"
                onClick={() => go(1)}
              >
                {page(0)}
              </button>
            ) : (
              page(high)
            )}
          </div>
          {turn && (
            <div
              key={`${turn.from} ${turn.to}`}
              className="leaf"
              data-turn={turn.to > turn.from ? 'on' : 'back'}
              inert
              onAnimationEnd={(e) => e.target === e.currentTarget && setTurn(null)}
            >
              <div className="side">{page(low)}</div>
              {wide && <div className="side rear">{page(high - 1)}</div>}
            </div>
          )}
        </div>
      </div>
      <div className="under">
        {at === 0 ? (
          <button type="button" className="go" data-act="open" onClick={() => go(1)}>
            {t.passport.open}
          </button>
        ) : (
          <div className="turns">
            <button
              type="button"
              aria-label={t.passport.before}
              data-act="before"
              onClick={() => go(-1)}
            >
              ‹
            </button>
            <span className="where" data-many={spreads > DOTS}>
              <span className="said" role="status">
                {t.passport.pageOf(now + 1, spreads)}
              </span>
              {spreads > DOTS ? (
                <b aria-hidden="true">
                  {now + 1}/{spreads}
                </b>
              ) : (
                Array.from({ length: spreads }, (_, k) => (
                  <i key={k} className={k === now ? 'on' : ''} />
                ))
              )}
            </span>
            <button
              type="button"
              aria-label={t.passport.after}
              data-act="after"
              disabled={at === last}
              onClick={() => go(1)}
            >
              ›
            </button>
          </div>
        )}
        {children}
      </div>
    </>
  );
}
