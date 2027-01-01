import { useState } from 'react';
import { MAX_LENGTH, MAX_PLAYERS } from '../../shared/game/config';
import type { InviteView } from '../../shared/view';
import { useSending } from '../hooks/sending';
import { Field } from '../components/Field';
import { useI18n } from '../i18n/context';
import { listOf } from '../i18n/listOf';
import { ask } from '../ui/ask';
import { useAccount } from './session';
import { join } from './account';
import { facesOf } from './faces';
import { useFriends } from './friends/known';
import type { Invite } from './invites';

interface Props {
  invite: Invite;
  view: InviteView;
  /** The names may have changed since they were read. */
  onRefused: () => void;
}

/** A name that waits for me, or a new one while predictions are written. */
export function NameChoice({ invite, view, onRefused }: Props) {
  const { t } = useI18n();
  const account = useAccount()?.name ?? '';
  const known = useFriends()?.card?.name ?? account;
  const faces = facesOf(view.names);
  const free = faces.filter((p) => p.free);
  const inside = faces.filter((p) => !p.free);
  const mayAdd = view.open && view.names.length < MAX_PLAYERS;
  const [adding, setAdding] = useState(!free.length);
  const [name, setName] = useState(known.slice(0, MAX_LENGTH.name));
  const { busy, run, submit } = useSending();
  const enter = async (as: string, claim: boolean) => {
    if (!(await join(invite, as, claim))) onRefused();
  };
  if (!free.length && !mayAdd)
    return <p className="wsub">{view.open ? t.group.full : t.group.closed}</p>;
  return (
    <>
      <p className="wsub ask">{t.group.whoAreYou}</p>
      {free.length > 0 && (
        <div className="names">
          {free.map((p, k) => (
            <button
              key={p.name}
              type="button"
              data-name={p.name}
              disabled={busy}
              style={{ '--c': p.color, '--k': k }}
              onClick={() =>
                void ask({ text: t.group.claimAsk(p.name), yes: t.group.enter }).then((yes) => {
                  if (yes) void run(() => enter(p.name, true));
                })
              }
            >
              <span className="e">{p.emoji}</span>
              {p.name}
            </button>
          ))}
          {mayAdd && !adding && (
            <button
              type="button"
              className="new"
              data-act="new-name"
              onClick={() => setAdding(true)}
            >
              <span className="e">➕</span>
              {t.group.newName}
            </button>
          )}
        </div>
      )}
      {mayAdd && adding && (
        <form className="panel newname" onSubmit={submit(() => enter(name.trim(), false))}>
          <div className="row">
            <Field
              id="myName"
              label={t.group.myName}
              bare
              required
              maxLength={MAX_LENGTH.name}
              value={name}
              onChange={setName}
            />
            <button type="submit" disabled={busy || !name.trim()}>
              {t.group.joinIt}
            </button>
          </div>
        </form>
      )}
      {inside.length > 0 && (
        <p className="muted">
          {t.group.inside(
            listOf(
              t.locale,
              inside.map((p) => p.name),
            ),
          )}
        </p>
      )}
    </>
  );
}
