import type { Status } from '../../shared/game/config';
import { Ended } from './Ended';
import { Entry } from './Entry';
import { Play } from './Play';
import { Rate } from './Rate';

/** The game's screen, by its phase. */
export function Screen({ status, me }: { status: Status; me: string }) {
  switch (status) {
    case 'entry':
      return <Entry me={me} />;
    case 'rate':
      return <Rate me={me} />;
    case 'play':
      return <Play me={me} />;
    case 'ended':
      return <Ended />;
  }
}
