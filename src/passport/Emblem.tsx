import type { PassportDesign } from '../../shared/passport';

interface Props {
  name: PassportDesign['emblem'];
  /** The foil, and what is behind it. */
  ink: string;
  ground: string;
}
const steps = (n: number) => Array.from({ length: n }, (_, k) => k);

/** The drawing in the middle of a cover, round 0, 0, within 62 each way. The strokes are inherited. */
export function Emblem({ name, ink, ground }: Props) {
  switch (name) {
    case 'compass':
      return (
        <>
          <circle r="50" />
          <circle r="45" strokeWidth="1" />
          {steps(4).map((k) => (
            <g key={k} transform={`rotate(${k * 90})`}>
              <path d="M0-62L9-9L0 0Z" fill={ink} />
              <path d="M0-62L-9-9L0 0Z" />
              <g transform="rotate(45)">
                <path d="M0-38L6-8L0 0Z" fill={ink} />
                <path d="M0-38L-6-8L0 0Z" />
              </g>
            </g>
          ))}
          <circle r="4" fill={ink} />
        </>
      );
    case 'globe':
      return (
        <>
          <circle r="50" />
          <ellipse rx="20" ry="50" />
          <ellipse rx="38" ry="50" />
          <path d="M0-50V50M-50 0H50M-44-24H44M-44 24H44" />
          <ellipse rx="70" ry="17" transform="rotate(-24)" strokeWidth="2.4" />
          <path
            transform="translate(63 -29) rotate(38)"
            d="M0-10l3 7 11 6v3l-11-3-1 7 4 3v2l-6-1-6 1v-2l4-3-1-7-11 3v-3l11-6Z"
            fill={ink}
          />
        </>
      );
    case 'van':
      return (
        <>
          <path d="M-54 26V-12Q-54-28-38-28H26Q36-28 42-18L54 2V26Z" strokeWidth="3" />
          <path d="M-46-18H-22V0H-46ZM-14-18H10V0H-14ZM18-18H28L40 0H18Z" fill={ink} />
          <path d="M-54 9H54M-40-28v-9H22v9M-30-37v-7h20v7M-4-37v-10h18v10" />
          {[-29, 31].map((x) => (
            <g key={x} transform={`translate(${x} 27)`}>
              <circle r="11" fill={ground} />
              <circle r="4" fill={ink} />
            </g>
          ))}
        </>
      );
    case 'peaks':
      return (
        <>
          <circle r="54" />
          <circle cy="-14" r="15" fill={ink} />
          {steps(12).map((k) => (
            <path key={k} transform={`translate(0 -14) rotate(${k * 30})`} d="M0-20V-28" />
          ))}
          <path d="M-50 22L-22-14L-6 6L14-24L50 22Z" fill={ground} strokeWidth="2.6" />
          <path d="M-22-14L-30-3l6 4 4-5 5 4ZM14-24L3-9l7 4 5-6 8 6 2-2Z" fill={ink} />
          <path d="M-46 30H46M-36 38H36M-22 46H22" />
        </>
      );
    case 'dice':
      return (
        <>
          <path d="M0-56L48-29V27L0 55L-48 27V-29ZM0 0L48-29M0 0L-48-29M0 0V55" strokeWidth="3" />
          <g fill={ink}>
            {[0, -22, 22].map((x) => (
              <ellipse key={x} cx={x} cy="-29" rx="6" ry="3.6" />
            ))}
            {[
              [-36, -8],
              [-12, 27],
              [-24, 9],
              [13, 7],
              [35, -6],
              [13, 33],
              [35, 20],
            ].map(([x, y]) => (
              <ellipse key={`${x} ${y}`} cx={x} cy={y} rx="4" ry="6" />
            ))}
          </g>
        </>
      );
    case 'tent':
      return (
        <>
          <path d="M0-34L52 34H-52Z" strokeWidth="3" />
          <path d="M0-34L16 34H-16Z" fill={ink} />
          <path d="M0-34l-7-10M0-34l7-10M-60 34H60M-48 42H48" />
          <path d="M34-46a13 13 0 1 0 12 18 11 11 0 0 1-12-18Z" fill={ink} />
          <path d="M-40-34v8M-44-30h8M-22-50v6M-25-47h6" />
        </>
      );
  }
}
