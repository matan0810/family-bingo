import { memo, useId } from 'react';
import type { PassportDesign } from '../../shared/passport';
import { useI18n } from '../i18n/context';
import { COVER, foilOf, LEATHER, TWIST } from './covers';
import { Emblem } from './Emblem';

const { width: W, height: H } = COVER;
const EDGE = `M16 0H294Q300 0 300 6V${H - 6}Q300 ${H} 294 ${H}H16Q0 ${H} 0 ${H - 16}V16Q0 0 16 0Z`;
const CORNERS = [24, W - 24].flatMap((x) => [24, H - 24].map((y) => [x, y] as const));

const Shine = ({ id, colors, box }: { id: string; colors: string[]; box: readonly number[] }) => {
  const stops = [...colors, ...colors.slice(1)];
  const [x1, y1, x2, y2] = box;
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" {...{ x1, y1, x2, y2 }}>
      {stops.map((color, k) => (
        <stop key={k} offset={k / (stops.length - 1)} stopColor={color} />
      ))}
    </linearGradient>
  );
};

/** The outside of a passport: leather, with a drawing and words pressed into it in foil. */
export const Cover = memo(function Cover({ design }: { design: PassportDesign }) {
  const { t } = useI18n();
  const id = useId();
  const leather = LEATHER[design.cover];
  const foil = `url(#${id}foil)`;
  // Its own shine: round the drawing's own middle.
  const pressed = `url(#${id}pressed)`;
  const { brand, brandToo, word, wordToo } = t.passport.onCover;
  return (
    <svg className="cover" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" data-cover={design.cover}>
      <Shine id={`${id}foil`} colors={foilOf(design)} box={[20, 30, 280, 400]} />
      <Shine id={`${id}pressed`} colors={foilOf(design)} box={[-80, -70, 80, 80]} />
      <filter id={`${id}leather`} x="0" y="0" width="1" height="1">
        <feTurbulence type="fractalNoise" baseFrequency=".42 .46" numOctaves="3" seed="3" />
        <feDiffuseLighting lightingColor="#fff" surfaceScale="1.5" result="light">
          <feDistantLight azimuth="225" elevation="58" />
        </feDiffuseLighting>
        <feComposite in="light" in2="SourceGraphic" operator="arithmetic" k1="1.12" k3=".08" />
        <feComposite in2="SourceGraphic" operator="in" />
      </filter>
      <filter id={`${id}deep`} x="-.1" y="-.1" width="1.2" height="1.2">
        <feDropShadow dx="-.7" dy="-.7" stdDeviation=".4" floodOpacity=".55" />
        <feDropShadow dx=".7" dy=".9" stdDeviation=".4" floodColor="#fff" floodOpacity=".28" />
      </filter>
      <linearGradient id={`${id}spine`} x2="1">
        <stop stopColor="#fff" stopOpacity=".1" />
        <stop offset=".86" stopOpacity="0" />
        <stop offset=".925" stopOpacity=".34" />
        <stop offset=".945" stopColor="#fff" stopOpacity=".16" />
        <stop offset="1" stopOpacity=".25" />
      </linearGradient>
      <g className="hide">
        <path d={EDGE} fill={leather} filter={`url(#${id}leather)`} />
        <path d={EDGE} fill={`url(#${id}spine)`} />
      </g>
      <g className="foil" filter={`url(#${id}deep)`}>
        <g fill="none" stroke={foil}>
          <rect x="15" y="15" width={W - 30} height={H - 30} rx="10" />
          <rect x="33" y="33" width={W - 66} height={H - 66} rx="4" />
          <path d={TWIST} />
        </g>
        {CORNERS.map(([x, y]) => (
          <g key={`${x} ${y}`} transform={`translate(${x} ${y})`}>
            <path d="M0-9L3-3L9 0L3 3L0 9L-3 3L-9 0L-3-3Z" fill={leather} stroke={foil} />
            <circle r="2" fill={foil} />
          </g>
        ))}
        <g fill={foil} textAnchor="middle">
          <text x="150" y="82" fontSize="27" letterSpacing="1">
            {brand}
          </text>
          <text x="150" y="102" fontSize="12" letterSpacing="4">
            {brandToo}
          </text>
          <text x="150" y="362" fontSize="45" letterSpacing="2">
            {word}
          </text>
          <text x="150" y="386" fontSize="15" letterSpacing="6">
            {wordToo}
          </text>
        </g>
        <g transform="translate(150 212)" stroke={pressed} fill="none">
          <g strokeWidth="1.1">
            {Array.from({ length: 96 }, (_, k) => (
              <path
                key={k}
                transform={`rotate(${k * 3.75})`}
                d={`M0-76V-${k % 4 ? (k % 2 ? 83 : 88) : 93}`}
              />
            ))}
          </g>
          <circle r="72" strokeWidth="1" />
          <g strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
            <Emblem name={design.emblem} ink={pressed} ground={leather} />
          </g>
        </g>
      </g>
    </svg>
  );
});
