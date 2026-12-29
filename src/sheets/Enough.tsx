import { SIZES } from '../../shared/game/config';
import { enough } from '../../shared/game/preview';
import { useI18n } from '../i18n/context';
import { activeItems, poolFor } from '../store/select';
import { useGame } from '../store/store';

/** Whether there are enough predictions for each board size, by the smallest pool of a card. */
export function Enough() {
  const s = useGame();
  const { t } = useI18n();
  const least = Math.min(...s.config.players.map((p) => poolFor(s, p).length));
  return (
    <>
      <p className="muted" id="enough">
        {t.predictionCount(activeItems(s).length)}{' '}
        {SIZES.map((n) => `${n}×${n} ${enough(least, n)}`).join(' · ')}
      </p>
      <p className="muted">{t.enoughNote}</p>
    </>
  );
}
