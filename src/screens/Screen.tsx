import { useI18n } from '../i18n/context';
import type { Stage } from '../store/select';
import { useGame } from '../store/store';
import { Code } from './Code';
import { Ended } from './Ended';
import { Entry } from './Entry';
import { Pick } from './Pick';
import { Play } from './Play';
import { Rate } from './Rate';
import { Welcome } from './Welcome';

export function Screen({ stage }: { stage: Stage }) {
  const { failure, me } = useGame();
  const { t } = useI18n();
  switch (stage) {
    case 'failed':
      return <p className="panel">{t.noConnection(failure ?? '')}</p>;
    case 'code':
      return <Code />;
    case 'welcome':
      return <Welcome />;
    case 'pick':
      return <Pick />;
    case 'load':
      return <p className="muted">{t.loading}</p>;
  }
  if (me === null) return null;
  switch (stage) {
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
