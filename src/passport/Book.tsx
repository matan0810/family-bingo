import { useEffect, useEffectEvent, memo, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n/context';
import { useFinger } from './finger';
import { useTurning } from './turning';
import { Turns } from './Turns';
import { useWide } from './wide';

interface Props {
  /** The cover first. Each is drawn only in sight, or two turns from it. */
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
/** A page: drawn once, and not again when leaves move or are still. */
const Drawn = memo(function Drawn({
  k,
  pages,
  blank,
  wide,
}: Pick<Props, 'pages' | 'blank'> & { k: number; wide: boolean }) {
  return (pages[k] ?? blank)(k % 2 && wide ? 'end' : 'start');
});

/**
 * A book whose leaves turn under the finger, by a tap on the page and by the arrows: a page at a time
 * on a phone, two side by side where there is room.
 */
export function Book({ pages, first, blank, leather, children }: Props) {
  const { t } = useI18n();
  const wide = useWide();
  const [place, setPlace] = useState(first);
  const book = useRef<HTMLDivElement>(null);
  // Side by side, the cover is alone and then an odd page faces the even one after it: the two sides
  // of a leaf are an even page, and the odd one after it.
  const step = wide ? 2 : 1;
  const last = Math.ceil((pages.length - 1) / step);
  const turned = Math.min(Math.ceil(place / step), last);
  const rtl = t.dir === 'rtl';
  const whole = (wide ? 180 : 100) * (rtl ? 1 : -1);
  const { moving, heading, go, hold } = useTurning({
    turned,
    last,
    onTurned: (n) => setPlace(n * step),
    paint: (leaf, p) => {
      const one = book.current?.querySelector<HTMLElement>(`[data-leaf="${leaf}"]`);
      if (!one) return;
      one.style.transform = `rotateY(${p * whole}deg)`;
      const dim = String(Math.sin(Math.PI * p));
      for (const shade of one.querySelectorAll<HTMLElement>(':scope > .side > .shade'))
        shade.style.opacity = dim;
    },
  });

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      go((e.key === 'ArrowLeft') === rtl ? 1 : -1);
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  const handlers = useFinger({ book, wide, rtl, shut: heading === 0, go, hold });
  const leaves = Array.from({ length: last + 1 }, (_, k) => k).filter(
    (k) => k >= turned - 2 && k <= turned + 2,
  );
  const drawn = { pages, blank, wide };
  return (
    <>
      <div className="desk" {...handlers}>
        <div
          className="book"
          ref={book}
          data-at={heading * step}
          data-wide={wide}
          data-shut={heading === 0}
          data-moving={moving !== null}
          style={{ '--leather': leather }}
        >
          <div className="board" />
          {leaves.map((k) => (
            <div
              key={k}
              className="leaf"
              data-leaf={k}
              style={{
                transform: `rotateY(${k < turned ? whole : 0}deg)`,
                zIndex: k === moving ? last + 1 : k < turned ? k : last - k,
              }}
            >
              <div className="side" data-seen={k === turned} inert={k !== turned}>
                <Drawn k={k * step} {...drawn} />
                <i className="shade" />
              </div>
              {wide && (
                <div className="side rear" data-seen={k === turned - 1} inert={k !== turned - 1}>
                  <Drawn k={k * 2 + 1} {...drawn} />
                  <i className="shade" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="under">
        {heading === 0 ? (
          // A tap on the cover does the same.
          <button type="button" className="go" data-act="open" onClick={() => go(1)}>
            {t.passport.open}
          </button>
        ) : (
          <Turns at={heading} of={last + 1} go={go} />
        )}
        {children}
      </div>
    </>
  );
}
