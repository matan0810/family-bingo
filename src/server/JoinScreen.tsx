import { useEffect, useState } from 'react';
import type { InviteView } from '../../shared/view';
import { Loading } from '../components/Loading';
import { useI18n } from '../i18n/context';
import { replace, useRoute } from '../router/route';
import { enter, fetchGroups, fetchInvite } from './account';
import { facesOf } from './faces';
import { refusalText } from './group';
import { parseInvite, saveJoining, useJoining, type Invite } from './invites';
import { NameChoice } from './NameChoice';
import { useAccount } from './session';
import { PrivacyLink } from './PrivacyLink';
import { SignInButton } from './SignInButton';

type Found = InviteView | Exclude<Awaited<ReturnType<typeof fetchInvite>>, InviteView>;

/** An invite, off the address at once: it would stay in the history, and be copied with it. */
export function JoinScreen() {
  const [, id, secret] = useRoute().parts;
  const invite = useJoining();
  useEffect(() => {
    if (id === undefined) return;
    saveJoining(parseInvite({ id, secret }) ?? null);
    replace('join');
  }, [id, secret]);
  if (id !== undefined) return <Loading />;
  return <Invited key={invite?.secret} invite={invite} />;
}

/** Whose invite it is, and then which name in it is mine. */
function Invited({ invite }: { invite: Invite | null }) {
  const { t } = useI18n();
  const signedIn = useAccount() !== null;
  const [found, setFound] = useState<Found | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!invite) return;
    let here = true;
    void (async () => {
      // One who is in already goes in.
      const mine = signedIn ? await fetchGroups() : [];
      if (here && Array.isArray(mine) && mine.some((g) => g.id === invite.id)) {
        enter(invite.id);
        return;
      }
      const next = await fetchInvite(invite);
      if (here) setFound(next);
    })();
    return () => {
      here = false;
    };
  }, [invite, signedIn, tries]);

  const again = () => setTries((n) => n + 1);
  if (invite && found === null) return <Loading />;
  if (!invite || found === null || typeof found === 'string') {
    const why = invite && typeof found === 'string' ? found : 'invite-wrong';
    return (
      <section className="welcome">
        <h1 className="wtitle">{t.group.inviteFailed}</h1>
        <p className="wsub" role="alert">
          {refusalText(why)}
        </p>
        {why !== 'invite-wrong' && (
          <button type="button" className="go" onClick={again}>
            {t.group.again}
          </button>
        )}
        <button type="button" className="ghost" data-act="home" onClick={() => replace('')}>
          {t.group.toHome}
        </button>
      </section>
    );
  }
  return (
    <section className="welcome">
      <div className="fam" aria-hidden="true">
        {facesOf(found.names).map((p, k) => (
          <span key={p.name} style={{ '--k': k }}>
            {p.emoji}
          </span>
        ))}
      </div>
      <p className="wsub over">{t.group.invitedTo}</p>
      <h1 className="wtitle" dir="auto">
        {found.title}
      </h1>
      {signedIn ? (
        <NameChoice invite={invite} view={found} onRefused={again} />
      ) : (
        <>
          <p className="wsub">{t.group.signInToJoin}</p>
          <SignInButton back="join" />
          <PrivacyLink />
        </>
      )}
    </section>
  );
}
