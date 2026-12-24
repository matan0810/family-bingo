import { useState } from 'react';
import { MAX_LENGTH, MAX_PLAYERS } from '../../shared/game/config';
import { formerPlayers } from '../../shared/game/logic';
import { useI18n } from '../i18n/context';
import { colorOf, who } from '../store/select';
import { withPlayer, type DraftProps } from '../store/settings';
import { useGame } from '../store/store';

export function Players({ draft, onEdit }: DraftProps) {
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
