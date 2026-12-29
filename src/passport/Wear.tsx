/** What makes a stamp look pressed by hand: rough edges, a fine grain, and places where less ink came. */
export function Wear({ id, seed }: { id: string; seed: number }) {
  return (
    <filter id={id} x="-.05" y="-.05" width="1.1" height="1.1" colorInterpolationFilters="sRGB">
      <feTurbulence
        type="fractalNoise"
        baseFrequency=".5"
        numOctaves="2"
        seed={seed}
        result="rough"
      />
      <feDisplacementMap in="SourceGraphic" in2="rough" scale="1.6" result="drawn" />
      <feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed={seed + 1} />
      <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -6 5.1" />
      <feComposite in="drawn" operator="in" result="grain" />
      <feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="2" seed={seed + 2} />
      <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.5 1.8" />
      <feComposite in="grain" operator="in" />
    </filter>
  );
}
