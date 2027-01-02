import { useEffect, useState, type ComponentType } from 'react';
import { strings } from '../i18n/current';
import { close } from '../router/route';
import { toast } from '../ui/toast';
import { again } from './again';

/** The windows, and what else comes after the first screen. */
export const windows = again(() => import('./windows'), 'SettingsSheet');

/**
 * A window whose code comes right after the first screen, so that it never delays it, and is
 * there by the time it is asked for. One that did not come is asked for again when it is opened;
 * failing then too, it says so and stays closed, and the screen under it goes on.
 */
export function lateDialog<P extends { open: boolean }>(
  pick: (all: Awaited<ReturnType<typeof windows>>) => ComponentType<P>,
): ComponentType<P> {
  let come: { Part: ComponentType<P> } | null = null;
  return function LateDialog(props: P) {
    const { open } = props;
    const [part, setPart] = useState(come);
    useEffect(() => {
      if (part) return;
      let here = true;
      windows().then(
        (all) => {
          come = { Part: pick(all) };
          if (here) setPart(come);
        },
        () => {
          if (!here || !open) return;
          toast(strings().group.refused.none);
          close();
        },
      );
      return () => {
        here = false;
      };
    }, [part, open]);
    return part && <part.Part {...props} />;
  };
}
