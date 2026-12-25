import { CEREMONIES } from '../../shared/game/config';
import { Choice } from '../components/Choice';
import { useI18n } from '../i18n/context';
import { setCeremony } from '../server/actions';
import { ceremonyOf } from '../store/select';
import { useGame } from '../store/store';

/** How the results are uncovered at the end. */
export function RevealPage() {
  const s = useGame();
  const { t } = useI18n();
  return (
    <>
      <Choice
        name="ceremony"
        label={t.ceremony.label}
        value={ceremonyOf(s)}
        onChoose={(next) => void setCeremony(next)}
        options={CEREMONIES.map((value) => ({ value, label: t.ceremony.names[value] }))}
      />
      <p className="muted">{t.ceremony.notes[ceremonyOf(s)]}</p>
    </>
  );
}
