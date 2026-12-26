import { INKS } from './inks';

/** What the stamps are drawn through: one that prints an emoji in ink alone, for each ink, and one of wear. */
export function InkFilters() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      {INKS.map((ink, k) => (
        <filter key={k} id={`ink${k}`} colorInterpolationFilters="sRGB">
          {/* The darker it was, the more ink. */}
          <feColorMatrix
            values={`${ink.map((c) => `0 0 0 0 ${c / 255}`).join(' ')} -.75 -1.05 -.45 2.15 0`}
          />
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
      ))}
      <filter id="worn">
        <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" />
        <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -5 4.1" />
        <feComposite in="SourceGraphic" operator="in" result="grain" />
        <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="9" />
        <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.2 1.55" />
        <feComposite in="grain" operator="in" />
      </filter>
    </svg>
  );
}
