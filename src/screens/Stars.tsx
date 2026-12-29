import { STARS } from '../../shared/game/config';
import type { Item } from '../../shared/game/types';
import { useI18n } from '../i18n/context';
import { rate } from '../server/actions';

export function Stars({ item, given }: { item: Item; given: number | undefined }) {
  const { t } = useI18n();
  return STARS.map((k) => {
    const on = given !== undefined && (k ? given >= k : given === 0);
    return (
      <button
        key={k}
        type="button"
        className={`star${on ? ' on' : ''}`}
        data-rate={item.id}
        data-k={k}
        aria-label={t.stars(k)}
        aria-pressed={given === k}
        // A tap on the current star lowers it by one.
        onClick={() => void rate(item.id, given === k && k > 0 ? k - 1 : k)}
      >
        {k ? '★' : '🥱'}
      </button>
    );
  });
}
