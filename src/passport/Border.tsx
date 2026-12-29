import type { StampDesign } from '../../shared/game/stamps';
import { pathOf } from './draw';
import { isRinged, RING } from './layout';
import { outline } from './shapes';

const RINGS = `M100 ${100 - RING.inner}a${RING.inner} ${RING.inner} 0 1 0 .01 0Z`;

/** A stamp's frame, in the ink's colour. */
export function Border({ shape, border }: Pick<StampDesign, 'shape' | 'border'>) {
  const line = (inset: number, width: number, dashes?: string) => (
    <path
      d={pathOf(outline(shape, inset), true)}
      fill="none"
      strokeWidth={width}
      strokeLinejoin="round"
      {...(dashes && { strokeDasharray: dashes })}
      {...(dashes?.startsWith('0') && { strokeLinecap: 'round' as const })}
    />
  );
  // Dots and dashes along a toothed edge would be lost in it: they go inside a plain one.
  const toothed = shape === 'seal' || shape === 'post';
  const ringed = isRinged(shape);
  return (
    <g stroke="currentColor">
      {border === 'double' && (
        <>
          {line(3, 5)}
          {line(10, 1.4)}
        </>
      )}
      {border === 'thick' && line(5, 9)}
      {border === 'dots' && (
        <>
          {line(2, 2)}
          {line(9, 4, '0 8')}
        </>
      )}
      {border === 'dash' && (
        <>
          {toothed ? line(2, 2) : line(3, 4.5, '13 5')}
          {toothed ? line(9, 3.5, '13 5') : line(10, 1.4)}
        </>
      )}
      {border === 'solid' && !ringed && (
        <>
          {line(3, 3)}
          {line(8, 3)}
        </>
      )}
      {ringed &&
        (border === 'solid' ? (
          <path
            d={`${pathOf(outline(shape, 2), true)}${RINGS}`}
            fill="currentColor"
            fillRule="evenodd"
            stroke="none"
          />
        ) : (
          <path d={RINGS} fill="none" strokeWidth="2" />
        ))}
    </g>
  );
}
