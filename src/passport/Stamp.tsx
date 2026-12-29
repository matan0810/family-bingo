import { memo, useId } from 'react';
import type { StampDesign } from '../../shared/game/stamps';
import { useI18n } from '../i18n/context';
import { Border } from './Border';
import { pathOf } from './draw';
import { FACES, PLAIN, useFaces, widthIn, type Face } from './faces';
import { ring } from './fit';
import { inkColor, inkMatrix } from './inks';
import { isRinged, lay, RING } from './layout';
import { outline } from './shapes';

/** What a stamp says, besides its look. */
export interface Print {
  title: string;
  symbols: readonly string[];
  at: number;
  /** Null while the results were not uncovered on this device: a stamp must not tell first. */
  place: number | null;
  won: boolean;
}

const inFace = ({ family, weight }: Face) => ({
  fontFamily: `Flags, '${family}', Rubik, sans-serif`,
  fontWeight: weight,
});
/** From the middle of the letters down to the line they stand on. */
const DROP = 0.34;
/** Between the letters round the ring. */
const APART = 1.6;
const sizeOf = (symbols: readonly string[]) => [1, 1, 0.8, 0.66][symbols.length] ?? 0.66;

function Round({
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
  const widths = [...text].map((letter) => widthIn(face, letter) * size + APART);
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

/** A game's stamp as it is in a passport: one ink, a little worn. */
export const Stamp = memo(function Stamp({ design, print }: { design: StampDesign; print: Print }) {
  const { t } = useI18n();
  const id = useId();
  const { title, at, place, won } = print;
  const { shape, border, ink } = design;
  const face = FACES[design.font];
  const ready = useFaces([face, PLAIN], title);
  const symbols = print.symbols.length ? print.symbols : ['🚗'];
  const laid = lay(design, title, (text) => widthIn(face, text) * face.scale);
  const { fitted, x, day: daySpot } = laid;
  const day = new Intl.DateTimeFormat(t.locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(at);
  const result = won
    ? `★ ${t.passport.won} ★`
    : place === null
      ? t.passport.covered
      : t.passport.place(place);
  const wear = Math.floor(at / 1000) % 97;
  const size =
    laid.symbols[1] * (laid.side ? ([1, 1, 0.76, 0.62][symbols.length] ?? 0.62) : sizeOf(symbols));
  const [top, bottom] = laid.title;
  const light = border === 'solid' && isRinged(shape) ? '#fff' : 'currentColor';
  return (
    <svg
      className="stamp"
      viewBox="-4 -4 208 208"
      style={{ color: inkColor(ink) }}
      aria-hidden="true"
      data-shape={shape}
      data-ink={ink}
      data-ready={ready}
    >
      <filter id={`${id}ink`} colorInterpolationFilters="sRGB">
        <feColorMatrix values={inkMatrix(ink)} />
        <feComposite in2="SourceAlpha" operator="in" />
      </filter>
      <filter
        id={`${id}worn`}
        x="-.05"
        y="-.05"
        width="1.1"
        height="1.1"
        colorInterpolationFilters="sRGB"
      >
        {/* Edges a little rough, a fine grain, and places where less ink came. */}
        <feTurbulence
          type="fractalNoise"
          baseFrequency=".5"
          numOctaves="2"
          seed={wear}
          result="rough"
        />
        <feDisplacementMap in="SourceGraphic" in2="rough" scale="1.6" result="drawn" />
        <feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed={wear + 1} />
        <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -6 5.1" />
        <feComposite in="drawn" operator="in" result="grain" />
        <feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="2" seed={wear + 2} />
        <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.5 1.8" />
        <feComposite in="grain" operator="in" />
      </filter>
      <g filter={`url(#${id}worn)`} fill="currentColor" textAnchor="middle">
        {won && <path d={pathOf(outline(shape, 0), true)} opacity=".13" />}
        <Border shape={shape} border={border} />
        {isRinged(shape) && (
          <g fill={light}>
            <Round
              text={t.brand.toUpperCase()}
              face={face.scale > 1.2 ? FACES.secular : face}
              size={17}
            />
            <Round text={day} face={PLAIN} size={15.5} bottom />
            {[-1, 1].map((side) => (
              <text key={side} x={100 + side * RING.radius} y="105.5" fontSize="15">
                ★
              </text>
            ))}
          </g>
        )}
        {laid.band && (
          <>
            <clipPath id={`${id}in`}>
              <path d={pathOf(outline(shape, 2), true)} />
            </clipPath>
            <rect width="200" y={top} height={bottom - top} clipPath={`url(#${id}in)`} />
          </>
        )}
        <g filter={`url(#${id}ink)`} fontSize={size} className="symbols-in-ink">
          {laid.side ? (
            symbols.map((symbol, k) => (
              <text
                key={symbol}
                x={laid.symbolsX}
                y={laid.symbols[0] + (k - (symbols.length - 1) / 2) * size * 1.15 + size * DROP}
              >
                {symbol}
              </text>
            ))
          ) : (
            <text x={laid.symbolsX} y={laid.symbols[0] + size * DROP}>
              {symbols.join('\u200b')}
            </text>
          )}
        </g>
        {laid.side && <path d="M130 54V146" stroke="currentColor" strokeWidth="1.6" />}
        <g
          className="title"
          fontSize={fitted.size * face.scale}
          style={inFace(face)}
          fill={laid.band ? '#fff' : 'currentColor'}
        >
          {fitted.lines.map(({ text, y }) => (
            <text key={y} x={x} y={y + fitted.size * DROP}>
              {text}
            </text>
          ))}
        </g>
        <g style={inFace(PLAIN)}>
          {daySpot && (
            <text x={x} y={daySpot[0] + daySpot[1] * DROP} fontSize={daySpot[1]}>
              {day}
            </text>
          )}
          <text
            className="result"
            x={x}
            y={laid.result[0] + laid.result[1] * DROP}
            fontSize={laid.result[1]}
          >
            {result}
          </text>
        </g>
      </g>
    </svg>
  );
});
