import { useState } from 'react';
import { MAX_LENGTH, MAX_PLAYERS } from '../../shared/game/config';
import type { InviteView } from '../../shared/view';
import { useI18n } from '../i18n/context';
import { ask } from '../ui/ask';
import { useAccount } from './session';
import { join } from './account';
import { facesOf } from './faces';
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
  const known = useAccount()?.name ?? '';
  const faces = facesOf(view.names);
  const free = faces.filter((p) => p.free);
  const inside = faces.filter((p) => !p.free);
  const mayAdd = view.open && view.names.length < MAX_PLAYERS;
  const [adding, setAdding] = useState(!free.length);
  const [name, setName] = useState(known.slice(0, MAX_LENGTH.name));
  const [busy, setBusy] = useState(false);
  const enter = async (as: string, claim: boolean) => {
    setBusy(true);
    if (!(await join(invite, as, claim))) {
      setBusy(false);
      onRefused();
    }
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
                  if (yes) void enter(p.name, true);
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
        <form
          className="panel newname"
          onSubmit={(e) => {
            e.preventDefault();
            void enter(name.trim(), false);
          }}
        >
          <div className="row">
            <input
              className="field"
              id="myName"
              required
              dir="auto"
              autoComplete="off"
              maxLength={MAX_LENGTH.name}
              aria-label={t.group.myName}
              placeholder={t.group.myName}
              value={name}
              onChange={(e) => setName(e.target.value)}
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
            new Intl.ListFormat(t.locale, { type: 'conjunction' }).format(
              inside.map((p) => p.name),
            ),
          )}
        </p>
      )}
    </>
  );
}
