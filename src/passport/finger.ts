import { useRef, type PointerEvent, type RefObject } from 'react';
import type { useTurning } from './turning';

/** A finger that moves less than this has tapped. */
const SLIP = 8;
/** A tap this near the binding turns back, where one page is seen. */
const NEAR = 0.3;

interface Finger {
  x: number;
  y: number;
  at: number;
  /** The way it first went, and the leaf it holds. */
  by: number;
  leaf: ReturnType<ReturnType<typeof useTurning>['hold']>;
}

interface Options extends Pick<ReturnType<typeof useTurning>, 'go' | 'hold'> {
  book: RefObject<HTMLElement | null>;
  wide: boolean;
  rtl: boolean;
  shut: boolean;
}

/** Turning by a finger or a mouse: a page is dragged, or tapped. */
export function useFinger({ book, wide, rtl, shut, go, hold }: Options) {
  const finger = useRef<Finger | null>(null);
  /** How far the finger went towards the turn it began, as a part of a whole one. */
  const wayOf = ({ x, by }: Finger, now: number) =>
    ((now - x) * by * (rtl ? 1 : -1)) / ((book.current?.offsetWidth ?? 1) * 0.9);

  const onDown = (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    finger.current = { x: e.clientX, y: e.clientY, at: e.timeStamp, by: 0, leaf: null };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    const held = finger.current;
    if (!held) return;
    const x = e.clientX - held.x;
    if (!held.by && Math.abs(x) > SLIP && Math.abs(x) > Math.abs(e.clientY - held.y)) {
      held.by = x > 0 === rtl ? 1 : -1;
      held.leaf = hold(held.by);
    }
    held.leaf?.move(wayOf(held, e.clientX));
  };
  const onUp = (e: PointerEvent) => {
    const held = finger.current;
    finger.current = null;
    if (!held) return;
    if (held.leaf) {
      const width = book.current?.offsetWidth ?? 1;
      const way = wayOf(held, e.clientX);
      held.leaf.letGo(way, (way * width) / Math.max(1, e.timeStamp - held.at));
    } else if (held.by) go(held.by);
    else if (Math.hypot(e.clientX - held.x, e.clientY - held.y) <= SLIP) tap(e);
  };
  /** On the page to come, or on the one that was. */
  const tap = (e: PointerEvent) => {
    const box = book.current?.getBoundingClientRect();
    if (!box || e.clientY < box.top || e.clientY > box.bottom) return;
    const across = (rtl ? box.right - e.clientX : e.clientX - box.left) / box.width;
    if (across < 0 || across > 1) return;
    go(shut || across > (wide ? 0.5 : NEAR) ? 1 : -1);
  };
  return {
    onPointerDown: onDown,
    onPointerMove: onMove,
    onPointerUp: onUp,
    onPointerCancel: () => {
      finger.current?.leaf?.letGo(0, 0);
      finger.current = null;
    },
  };
}
