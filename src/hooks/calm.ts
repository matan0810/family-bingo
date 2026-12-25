/** Whether the visitor asked their device for less motion. */
export const isCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
