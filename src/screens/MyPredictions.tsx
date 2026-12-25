import { PredictionRow } from '../components/PredictionRow';
import { byTime } from '../../shared/game/logic';
import { useI18n } from '../i18n/context';
import { openEdit } from '../store/predictions';
import { useGame } from '../store/store';

/** Mine while rating, the newest first: the words may still change. */
export function MyPredictions({ me }: { me: string }) {
  const { items } = useGame();
  const { t } = useI18n();
  const mine = items.filter((i) => i.author === me).sort((a, b) => byTime(b, a));
  return (
    <ul id="list">
      {!mine.length && <li className="empty">{t.noPredictions}</li>}
      {mine.map((i) => (
        <PredictionRow
          key={i.id}
          item={i}
          after={
            <button
              type="button"
              className="ghost"
              data-edit={i.id}
              aria-label={t.edit}
              onClick={() => openEdit(i)}
            >
              ✏️
            </button>
          }
        />
      ))}
    </ul>
  );
}
