import { useI18n } from '../i18n/context';
import { startRating } from '../store/phases';
import { ratersOf, whoAll } from '../store/select';
import { useGame } from '../store/store';
import { Enough } from './Enough';
import { NextStep } from './NextStep';

export function EntryStep() {
  const s = useGame();
  const { t } = useI18n();
  return (
    <NextStep
      title={t.entryNext}
      act="rate"
      label={s.ratings.length ? t.backToRating : t.toRating}
      run={startRating}
    >
      <p className="muted">{t.entryNextNote(whoAll(s, ratersOf(s)))}</p>
      <Enough />
    </NextStep>
  );
}
