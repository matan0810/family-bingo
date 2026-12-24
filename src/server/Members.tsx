import { useState } from 'react';
import { can, type Role } from '../../shared/capabilities';
import { MAX_LENGTH, MAX_PLAYERS } from '../../shared/game/config';
import type { GroupView, MemberView } from '../../shared/view';
import { useI18n } from '../i18n/context';
import { addName, offer } from './manage';
import { MemberRow } from './MemberRow';

export function Members({ view, role }: { view: GroupView; role: Role }) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const playing = view.members.filter((m) => !m.away);
  const away = view.members.filter((m) => m.away);
  const manages = can(role, 'settings.write');
  const writing = view.status === 'entry';
  const room = playing.length < MAX_PLAYERS;
  // An admin's name is freed by the owner alone.
  const mayFree = (m: MemberView) =>
    can(role, 'member.release') &&
    m.id !== view.me &&
    !m.waiting &&
    (m.role === 'member' || (m.role === 'admin' && role === 'owner'));
  const offered = can(role, 'group.handover')
    ? view.members.find((m) => m.id === view.offeredTo)
    : undefined;
  return (
    <>
      <p className="label">{t.group.members}</p>
      <ul className="people" id="grpPeople">
        {playing.map((m) => (
          <MemberRow key={m.id} member={m} manages={manages} writing={writing} frees={mayFree(m)} />
        ))}
      </ul>
      {offered && (
        <p className="muted">
          {t.group.offeredTo(offered.name)}{' '}
          <button
            type="button"
            className="ghost small"
            data-grp="unoffer"
            onClick={() => offer(null)}
          >
            {t.group.unoffer}
          </button>
        </p>
      )}
      {manages && writing && room && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void addName(name.trim()).then((ok) => {
              if (ok) setName('');
            });
          }}
        >
          <div className="row">
            <input
              className="field"
              id="grpNew"
              required
              dir="auto"
              autoComplete="off"
              maxLength={MAX_LENGTH.name}
              aria-label={t.newPlayer}
              placeholder={t.newPlayer}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button type="submit" className="ghost" data-grp="add">
              {t.add}
            </button>
          </div>
          <p className="muted">{t.group.addNote}</p>
        </form>
      )}
      {manages && !writing && <p className="muted">{t.playersLocked}</p>}
      {manages && away.length > 0 && (
        <div className="chips">
          <span className="muted">{t.removed}</span>
          {away.map((m) => (
            <button
              key={m.id}
              type="button"
              className="ghost"
              data-back={m.name}
              disabled={!writing || !room}
              onClick={() => void addName(m.name)}
            >
              ↩️ {m.name}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
