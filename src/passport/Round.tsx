import { useI18n } from '../i18n/context';
import { DROP, inFace, widthIn, type Face } from './faces';
import { ring } from './fit';
import { RING } from './layout';

/** Between the letters round the ring. */
const APART = 1.6;

/** Words round a stamp's ring: along its top, or along its bottom. */
export function Round({
  text,
  face,
  size,
  bottom,
}: {
  text: string;
  face: Face;
  size: number;
  bottom?: boolean;
}) {
  const { t } = useI18n();
  const widths = Array.from(text, (letter) => widthIn(face, letter) * size + APART);
  const letters = ring(text, widths, {
    radius: RING.radius,
    rtl: t.dir === 'rtl' && !bottom,
    bottom: !!bottom,
  });
  return (
    <g fontSize={size} style={inFace(face)}>
      {letters.map(({ letter, x, y, turn }, k) => (
        <text key={k} dy={`${DROP}em`} transform={`translate(${x} ${y}) rotate(${turn})`}>
          {letter}
        </text>
      ))}
    </g>
  );
}
