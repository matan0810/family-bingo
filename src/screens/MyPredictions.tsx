import { PredictionRow } from '../components/PredictionRow';
import { secs } from '../game/logic';
import { useI18n } from '../i18n/context';
import { deletePrediction, openEdit } from '../store/predictions';
import { useGame } from '../store/store';
import { useTexts } from '../store/texts';

/** Mine, the newest first: editable until the rating ends, deletable only while writing. */
export function MyPredictions({ me, canDelete }: { me: string; canDelete: boolean }) {
  const { items } = useGame();
  const { t } = useI18n();
  const mine = items
    .filter((i) => i.author === me)
    .sort((a, b) => (secs(a.at) === secs(b.at) ? 0 : secs(b.at) - secs(a.at)));
  useTexts(mine);
  return (
    <ul id="list">
      {!mine.length && <li className="empty">{t.noPredictions}</li>}
      {mine.map((i) => (
        <PredictionRow
          key={i.id}
          item={i}
          after={
            <>
              <button
                type="button"
                className="ghost"
                data-edit={i.id}
                aria-label={t.edit}
                onClick={() => openEdit(i)}
              >
                ✏️
              </button>
              {canDelete && (
                <button
                  type="button"
                  className="ghost"
                  data-del={i.id}
                  aria-label={t.remove}
                  onClick={() => deletePrediction(i.id)}
                >
                  🗑️
                </button>
              )}
            </>
          }
        />
      ))}
    </ul>
  );
}
