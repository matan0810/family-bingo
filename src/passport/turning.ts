import { useEffect, useRef, useState } from 'react';
import { isCalm } from '../hooks/calm';

/** A whole turn, and one that hurries because another was asked for meanwhile. */
const TURN_MS = 620;
const HURRY_MS = 260;
/** Let go past this much of the way, or faster than this in pixels a millisecond, it turns. */
const ENOUGH = 0.35;
const FLICK = 0.35;

/** Slow at both ends; and slowing only, for a leaf that a finger has set going. */
const swing = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;
const settle = (x: number) => 1 - (1 - x) ** 3;

/** The leaf on its way: `p` is how far it is turned, 0 to 1. */
interface Moving {
  leaf: number;
  from: number;
  to: number;
  p: number;
}
interface Options {
  /** How many leaves are turned when it is still, and how many can be. */
  turned: number;
  last: number;
  onTurned: (turned: number) => void;
  /** Draws a leaf so far turned. */
  paint: (leaf: number, p: number) => void;
}

/**
 * Turns the leaves of a book, one at a time: by a finger that holds one, or by itself. What is asked
 * for while a leaf moves is not lost: the next follows it.
 */
export function useTurning({ turned, last, onTurned, paint }: Options) {
  /** The leaf that moves, and where the book is going, for what is drawn by React. */
  const [shown, setShown] = useState<{ leaf: number; heading: number } | null>(null);
  const moving = useRef<Moving | null>(null);
  const goal = useRef(turned);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const clamp = (n: number) => Math.min(last, Math.max(0, n));
  const begin = (from: number, to: number) => {
    const leaf = Math.min(from, to);
    const one: Moving = { leaf, from, to, p: to > from ? 0 : 1 };
    moving.current = one;
    setShown({ leaf, heading: to });
    return one;
  };
  /** Goes the rest of the way, on or back to where it was. */
  const finish = (one: Moving, to: number, ease: (x: number) => number) => {
    const start = one.p;
    const end = to > one.leaf ? 1 : 0;
    const whole = goal.current === to ? TURN_MS : HURRY_MS;
    const time = Math.max(160, whole * Math.abs(end - start));
    let began: number | undefined;
    setShown({ leaf: one.leaf, heading: to });
    const step = (now: number) => {
      began ??= now;
      const x = Math.min(1, (now - began) / time);
      one.p = start + (end - start) * ease(x);
      paint(one.leaf, one.p);
      if (x < 1) {
        frame.current = requestAnimationFrame(step);
        return;
      }
      moving.current = null;
      onTurned(to);
      if (goal.current === to) setShown(null);
      else leave(to);
    };
    frame.current = requestAnimationFrame(step);
  };
  const leave = (from: number) => {
    const to = from + Math.sign(goal.current - from);
    finish(begin(from, to), to, swing);
  };

  const go = (by: number) => {
    goal.current = clamp((moving.current ? goal.current : turned) + by);
    if (moving.current || goal.current === turned) return;
    if (isCalm()) onTurned(goal.current);
    else leave(turned);
  };
  /** A finger takes hold of the next leaf, or of the last one; null when there is none, or one moves. */
  const hold = (by: number) => {
    const to = clamp(turned + by);
    if (moving.current || to === turned) return null;
    const one = begin(turned, to);
    goal.current = to;
    return {
      /** `way`: how much of a whole turn the finger has gone. */
      move: (way: number) => {
        const p = Math.min(1, Math.max(0, way));
        one.p = to > one.from ? p : 1 - p;
        paint(one.leaf, one.p);
      },
      letGo: (way: number, speed: number) => {
        const turns = speed > FLICK || (way > ENOUGH && speed > -FLICK);
        goal.current = turns ? to : one.from;
        finish(one, goal.current, settle);
      },
    };
  };
  return { moving: shown?.leaf ?? null, heading: shown?.heading ?? turned, go, hold };
}
