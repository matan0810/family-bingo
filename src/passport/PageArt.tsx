import { memo, useId } from 'react';
import { PAGE, PAPER_LINES, ridgesOf, SCENES, STARS, type SceneName } from './scenery';

const { width: W, height: H } = PAGE;
const CACTUS =
  'M0 0V-46a5 5 0 0 1 10 0V0ZM10-18h8a5 5 0 0 0 5-5v-9a3 3 0 0 1 6 0v10a10 10 0 0 1-10 10h-9Z' +
  'M0-12h-7a10 10 0 0 1-10-10v-7a3 3 0 0 1 6 0v6a5 5 0 0 0 5 5h6Z';

interface Props {
  scene: SceneName;
  dark: boolean;
  /** The land alone, with nothing that would be in a stamp's way. */
  bare?: boolean;
}

/** The sun or the moon, with rings of light round it. */
function Light({ dark, bare, sky }: { dark: boolean; bare: boolean; sky: string }) {
  const [x, y, r, color] = dark ? [258, 120, 20, '#ffe9b0'] : [88, 228, 30, '#f08a4b'];
  return (
    <>
      {dark &&
        STARS.map((s, k) => (
          <circle key={k} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={s.opacity} />
        ))}
      <g fill="none" stroke={color} strokeWidth=".8">
        {Array.from({ length: 10 }, (_, k) => k + 1).map((k) => (
          <circle key={k} cx={x} cy={y} r={r + k * k * 1.5 + k * 5} opacity={0.55 - k * 0.05} />
        ))}
      </g>
      {!bare && <circle cx={x} cy={y} r={r} fill={color} opacity={dark ? 1 : 0.85} />}
      {!bare && dark && <circle cx={x + 9} cy={y - 5} r={r * 0.86} fill={sky} />}
    </>
  );
}

/** What stands on a scene's second or third ridge. */
function Things({
  scene,
  k,
  height,
}: {
  scene: SceneName;
  k: number;
  height: (x: number) => number;
}) {
  if (scene === 'sea' && k === 1)
    return (
      <g transform={`translate(236 ${height(236) - 2})`}>
        <path d="M-22 0h44l-8 11h-28Z" fill="#a33b3b" />
        <path d="M-1-3V-52L-24-3Z" fill="#fffaf0" stroke="#c98" strokeWidth=".6" />
        <path d="M3-3V-46L22-3Z" fill="#ffd9a0" stroke="#c98" strokeWidth=".6" />
      </g>
    );
  if (scene === 'desert' && k === 2)
    return (
      <g fill="#4c7a55" stroke="#fff" strokeWidth=".7" strokeOpacity=".6">
        <path transform={`translate(70 ${height(70) + 6})`} d={CACTUS} />
        <path transform={`translate(278 ${height(278) + 6}) scale(.75)`} d={CACTUS} />
      </g>
    );
  return null;
}

export const Scenery = memo(function Scenery({ scene, dark, bare = false }: Props) {
  const id = useId();
  const sky = SCENES[scene][dark ? 'night' : 'day'];
  return (
    <>
      <linearGradient id={`${id}sky`} x2="0" y2="1">
        <stop stopColor={sky[0]} />
        <stop offset=".45" stopColor={sky[1]} />
        <stop offset=".72" stopColor={sky[2]} />
      </linearGradient>
      <rect width={W} height={H} fill={`url(#${id}sky)`} />
      <Light dark={dark} bare={bare} sky={sky[0]} />
      {ridgesOf(scene).map((ridge, k) => {
        const color = dark ? `color-mix(in srgb, ${ridge.color} 45%, #0b1030)` : ridge.color;
        return (
          <g key={ridge.color}>
            <clipPath id={`${id}land${k}`}>
              <path d={ridge.area} />
            </clipPath>
            <linearGradient id={`${id}color${k}`} x2="0" y2="1">
              <stop style={{ stopColor: color }} />
              <stop offset="1" style={{ stopColor: color }} stopOpacity=".72" />
            </linearGradient>
            <path d={ridge.area} fill={sky[2]} />
            <path d={ridge.area} fill={`url(#${id}color${k})`} />
            <g fill="none" stroke="#fff">
              <path
                d={ridge.lines}
                clipPath={`url(#${id}land${k})`}
                strokeWidth=".7"
                opacity={dark ? 0.22 : 0.5}
              />
              <path d={ridge.top} strokeWidth="1.1" opacity={dark ? 0.35 : 0.8} />
            </g>
            {ridge.trees && (
              <path
                d={ridge.trees}
                style={{ fill: color }}
                stroke="#fff"
                strokeWidth=".5"
                strokeOpacity=".5"
              />
            )}
            {!bare && <Things scene={scene} k={k} height={ridge.height} />}
          </g>
        );
      })}
    </>
  );
});

/** A page's paper: the scene, faint, under the fine lines of a printed document. */
export function PageArt({ scene, dark, bare = false }: Props) {
  const soft = bare ? (dark ? 0.9 : 0.42) : dark ? 0.95 : 0.62;
  return (
    <svg className="art" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <rect width={W} height={H} fill={dark ? '#1a1f3f' : '#fcf6e8'} />
      <g opacity={soft}>
        <Scenery scene={scene} dark={dark} bare={bare} />
      </g>
      <path
        d={PAPER_LINES}
        fill="none"
        stroke={dark ? '#8fa3e8' : '#c9793f'}
        strokeWidth=".5"
        opacity=".34"
      />
    </svg>
  );
}
