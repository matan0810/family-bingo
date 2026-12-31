import { useState } from 'react';
import { STOPS, type AdminOverview, type Stop } from '../../../shared/admin';
import { Fold } from '../../components/Fold';
import { useSending } from '../../hooks/sending';
import { useI18n } from '../../i18n/context';
import { setStop } from './actions';

interface Props {
  stopped: readonly Stop[];
  onChange: (site: AdminOverview) => void;
}

/** For when something goes wrong: what can be stopped. Folded away, unless something is. */
export function Stops({ stopped, onChange }: Props) {
  const { t } = useI18n();
  // As the page opened: what is allowed again does not fold away under the finger.
  const [open] = useState(stopped.length > 0);
  const { busy, run } = useSending();
  const change = async (what: Stop, stop: boolean) => {
    const site = await setStop(what, stop);
    if (site) onChange(site);
  };
  return (
    <Fold id="stops" title={t.admin.stopsTitle} open={open}>
      {STOPS.map((what) => {
        const words = t.admin.stops[what];
        const now = stopped.includes(what);
        return (
          <div key={what} className="halt">
            <p>{now ? words.stopped : words.text}</p>
            <button
              type="button"
              className={now ? 'wide' : 'wide bad'}
              data-stop={what}
              disabled={busy}
              onClick={() => void run(() => change(what, !now))}
            >
              {now ? words.resume : words.stop}
            </button>
          </div>
        );
      })}
    </Fold>
  );
}
