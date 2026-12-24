import { useState } from 'react';
import { MAX_LENGTH, MAX_PLAYERS } from '../config';
import { formerPlayers } from '../game/logic';
import { useI18n } from '../i18n/context';
import { colorOf, who, whoAll } from '../store/select';
import { saveDraft, withAdmin, withPlayer, type Draft } from '../store/settings';
import { useGame } from '../store/store';
import { DangerZone } from './DangerZone';
import { FamilyCode } from './FamilyCode';

interface Props {
  draft: Draft;
  dirty: boolean;
  onEdit: (draft: Draft | null) => void;
}

function Players({ draft, onEdit }: Omit<Props, 'dirty'>) {
  const s = useGame();
  const { t } = useI18n();
  const [name, setName] = useState('');
  const { players, founders } = s.config;
  const writing = s.game.status === 'entry';
  const former = formerPlayers(s.items, s.marks, s.looks, players).filter(
    (p) => !draft.players.includes(p),
  );
  const add = (p: string) => {
    const next = withPlayer(draft, p);
    if (next) onEdit(next);
    return next !== null;
  };
  return (
    <>
      <h3>{t.players}</h3>
      <div className="chips" id="cfgPlayers">
        {draft.players.map((p) => (
          <span key={p} className="fixed" style={{ '--c': colorOf(s, p) }}>
            {who(s, p)}
            {founders.includes(p) && ' 👑'}
          </span>
        ))}
      </div>
      <div className="row">
        <input
          className="field"
          id="cfgNew"
          maxLength={MAX_LENGTH.name}
          aria-label={t.newPlayer}
          placeholder={t.newPlayer}
          disabled={!writing}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button
          type="button"
          className="ghost"
          data-cfg="add"
          disabled={!writing}
          onClick={() => {
            if (add(name)) setName('');
          }}
        >
          {t.add}
        </button>
      </div>
      <p className="muted">
        {writing ? t.playersNote(draft.players.length, MAX_PLAYERS) : t.playersLocked}
      </p>
      {former.length > 0 && (
        <div className="chips" id="cfgFormer">
          <span className="muted">{t.removed}</span>
          {former.map((p) => (
            <button
              key={p}
              type="button"
              className="ghost"
              data-cfg="back"
              data-p={p}
              disabled={!writing}
              onClick={() => add(p)}
            >
              ↩️ {p}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function Admins({ draft, onEdit }: Omit<Props, 'dirty'>) {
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

/** The founders' settings: a draft, written only by "save". The danger zone acts at once. */
export function GameTab({ draft, dirty, onEdit }: Props) {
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
