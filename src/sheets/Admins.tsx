import { useI18n } from '../i18n/context';
import { colorOf, who, whoAll } from '../store/select';
import { withAdmin, type DraftProps } from '../store/settings';
import { useGame } from '../store/store';

export function Admins({ draft, onEdit }: DraftProps) {
  const s = useGame();
  const { t } = useI18n();
  const { founders } = s.config;
  return (
    <>
      <h3>{t.admins}</h3>
      <p className="muted" id="cfgFounders">
        {t.adminsNote(whoAll(s, founders))}
      </p>
      <div className="chips" id="cfgAdmins">
        {draft.players
          .filter((p) => !founders.includes(p))
          .map((p) => {
            const on = draft.admins.includes(p);
            return (
              <button
                key={p}
                type="button"
                className={`ghost pick toggle${on ? ' on' : ''}`}
                style={{ '--c': colorOf(s, p) }}
                data-cfg="admin"
                data-p={p}
                aria-pressed={on}
                onClick={() => onEdit(withAdmin(draft, p))}
              >
                <span className="box">{on && '✓'}</span>
                {who(s, p)}
              </button>
            );
          })}
      </div>
    </>
  );
}
