import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { roadPath } from './roadPath';

interface Road {
  all: string;
  /** How far along it each stop is. */
  stops: number[];
}

/** The road through the pins, as they are laid out now. */
function measure(map: HTMLElement): Road {
  const box = map.getBoundingClientRect();
  const pins = [...map.querySelectorAll('.pin')].map((pin) => {
    const at = pin.getBoundingClientRect();
    return { x: at.left - box.left + at.width / 2, y: at.top - box.top + at.height / 2 };
  });
  const middle = box.width / 2;
  // In from the top, and on past the bottom.
  const paths = roadPath([{ x: middle, y: 16 }, ...pins, { x: middle, y: box.height + 40 }]);
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  return {
    all: paths.at(-1) ?? '',
    stops: paths.slice(1, -1).map((d) => {
      path.setAttribute('d', d);
      return path.getTotalLength();
    }),
  };
}

/** The stops, a road that winds through them, and a car at stop `at`. */
export function RoadMap({
  at,
  count,
  children,
}: {
  at: number;
  count: number;
  children: ReactNode;
}) {
  const map = useRef<HTMLDivElement>(null);
  const [road, setRoad] = useState<Road | null>(null);
  const [there, setThere] = useState(false);
  useLayoutEffect(() => {
    const element = map.current;
    if (!element) return;
    const draw = () => setRoad(measure(element));
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(element);
    // It starts at the top, and drives in.
    const start = setTimeout(() => setThere(true), 60);
    return () => {
      watch.disconnect();
      clearTimeout(start);
    };
  }, [count]);
  return (
    <div className="map" ref={map}>
      {road && (
        <>
          <svg aria-hidden="true">
            <path d={road.all} />
            <path d={road.all} className="stripe" />
          </svg>
          <span
            className="car"
            aria-hidden="true"
            style={{
              offsetPath: `path("${road.all}")`,
              offsetDistance: `${there ? (road.stops[at] ?? 0) : 0}px`,
            }}
          >
            🚗
          </span>
        </>
      )}
      {children}
    </div>
  );
}
