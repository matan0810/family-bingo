import { lazy, Suspense, useState, type ComponentType, type ReactNode } from 'react';

/**
 * A page downloaded when it is opened. One that could not be is asked for again the next time it is
 * opened, where `lazy` alone would fail until the page is refreshed.
 */
export function later<P extends object>(
  load: () => Promise<ComponentType<P>>,
): ComponentType<{ props: P; waiting: ReactNode }> {
  const start = () =>
    lazy(async () => {
      try {
        return { default: await load() };
      } catch (error) {
        Page = start();
        throw error;
      }
    });
  let Page = start();
  return function Later({ props, waiting }: { props: P; waiting: ReactNode }) {
    // The one this visit began with, however the next one will be asked for. The boundary is in here,
    // below the state: one above would lose it at every wait, and ask again without end.
    const [Now] = useState(() => Page);
    return (
      <Suspense fallback={waiting}>
        <Now {...props} />
      </Suspense>
    );
  };
}
