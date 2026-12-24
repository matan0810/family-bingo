import { MAX_LENGTH } from '../../shared/game/config';
import { useI18n } from '../i18n/context';
import type { DraftProps } from '../store/draft';
import { saveDraft } from './settings';
import { Admins } from './Admins';
import { DangerZone } from './DangerZone';
import { FamilyCode } from './FamilyCode';
import { Players } from './Players';

/** The founders' settings: a draft, written only by "save". The danger zone acts at once. */
export function GameTab({ draft, dirty, onEdit }: DraftProps & { dirty: boolean }) {
  const { t } = useI18n();
  const save = async () => {
    if (await saveDraft(draft)) onEdit(null);
  };
  return (
    <section className="pane" id="cfgBox">
      <h3>{t.title}</h3>
      <input
        className="field"
        id="cfgTitle"
        dir="auto"
        maxLength={MAX_LENGTH.title}
        aria-label={t.title}
        placeholder={t.titleExample}
        value={draft.title}
        onChange={(e) => onEdit({ ...draft, title: e.target.value })}
      />
      <Players draft={draft} onEdit={onEdit} />
      <Admins draft={draft} onEdit={onEdit} />
      <FamilyCode code={draft.code} onChange={(code) => onEdit({ ...draft, code })} />
      <div className="row save">
        <button type="button" id="cfgSave" disabled={!dirty} onClick={() => void save()}>
          {t.saveChanges}
        </button>
      </div>
      <DangerZone dirty={dirty} />
    </section>
  );
}
