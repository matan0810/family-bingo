import { useState } from 'react';
import { can, type Role } from '../../shared/capabilities';
import { MAX_LENGTH, MAX_PLAYERS } from '../../shared/game/config';
import type { GroupView, MemberView } from '../../shared/view';
import { useSending } from '../hooks/sending';
import { Field } from '../components/Field';
import { useI18n } from '../i18n/context';
import { InviteKnown } from './InviteKnown';
import { addName } from './manage';
import { MemberRow } from './MemberRow';

export function Members({ view, role }: { view: GroupView; role: Role }) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const { busy, run, submit } = useSending();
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
  return (
    <>
      <ul className="roster" id="grpPeople">
        {playing.map((m) => (
          <MemberRow key={m.id} member={m} manages={manages} writing={writing} frees={mayFree(m)} />
        ))}
      </ul>
      {manages && writing && room && (
        <InviteKnown view={view} room={MAX_PLAYERS - playing.length} />
      )}
      {manages && writing && room && (
        <form
          onSubmit={submit(async () => {
            if (await addName(name.trim())) setName('');
          })}
        >
          <div className="row">
            <Field
              id="grpNew"
              label={t.newPlayer}
              bare
              required
              maxLength={MAX_LENGTH.name}
              value={name}
              onChange={setName}
            />
            <button type="submit" className="ghost" data-grp="add" disabled={busy}>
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
              disabled={busy || !writing || !room}
              onClick={() => void run(() => addName(m.name))}
            >
              ↩️ {m.name}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
