import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

/** As long as styles/play.css takes to fill a cell. */
const HOLD_MS = 600;
/** A finger that moves further is scrolling. */
const SLIP = 12;

interface Handlers {
  /** Held long enough; none where holding does nothing. */
  onHold: (() => void) | null;
  /** Let go before that. */
  onTap: () => void;
}

/** Tells a long press from a tap: by finger, mouse, or the space bar. */
export function useHold({ onHold, onTap }: Handlers) {
  /** Where on the element it is held now. */
  const [at, setAt] = useState<{ x: string; y: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const from = useRef({ x: 0, y: 0 });
  /** The click that ends a long press is part of it. */
  const swallow = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);

  const start = (x: string, y: string) => {
    swallow.current = false;
    if (!onHold) return;
    setAt({ x, y });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      swallow.current = true;
      setAt(null);
      onHold();
    }, HOLD_MS);
  };
  const stop = () => {
    clearTimeout(timer.current);
    setAt(null);
  };
  return {
    held: at,
    handlers: {
      onPointerDown: (e: PointerEvent) => {
        if (e.button !== 0) return;
        const box = e.currentTarget.getBoundingClientRect();
        from.current = { x: e.clientX, y: e.clientY };
        start(`${e.clientX - box.left}px`, `${e.clientY - box.top}px`);
      },
      onPointerMove: (e: PointerEvent) => {
        if (at && Math.hypot(e.clientX - from.current.x, e.clientY - from.current.y) > SLIP) stop();
      },
      onPointerUp: () => {
        stop();
        // After the click, which not every phone sends.
        setTimeout(() => (swallow.current = false), 50);
      },
      onPointerLeave: stop,
      onPointerCancel: stop,
      onContextMenu: (e: { preventDefault: () => void }) => {
        if (at || swallow.current) e.preventDefault();
      },
      onClick: () => {
        if (!swallow.current) onTap();
        swallow.current = false;
      },
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key !== ' ') return;
        e.preventDefault();
        if (!e.repeat) start('50%', '50%');
      },
      onKeyUp: (e: KeyboardEvent) => {
        if (e.key !== ' ') return;
        e.preventDefault();
        if (!swallow.current) onTap();
        swallow.current = false;
        stop();
      },
      onBlur: stop,
    },
  };
}
