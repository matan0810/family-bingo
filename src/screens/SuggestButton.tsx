import type { Item } from '../../shared/game/types';
import { useI18n } from '../i18n/context';
import { openSuggest } from '../store/predictions';
import { useGame } from '../store/store';

/** Offers the author another wording, once. */
export function SuggestButton({ item }: { item: Item }) {
  const s = useGame();
  const { t } = useI18n();
  if (s.suggestionsOut.some((x) => x.from === s.me && x.item === item.id))
    return <span className="sent">{t.suggestionSent}</span>;
  return (
    <button
      type="button"
      className="star write"
      data-suggest={item.id}
      aria-label={t.suggest}
      onClick={() => openSuggest(item)}
    >
      ✏️
    </button>
  );
}
