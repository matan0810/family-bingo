import { useEffect } from 'react';
import type { InviteView } from '../../shared/view';
import { Loading } from '../components/Loading';
import { useAnswer } from '../hooks/answer';
import { useI18n } from '../i18n/context';
import { replace, useRoute } from '../router/route';
import { enter, fetchGroups, fetchInvite } from './account';
import type { Answer, Why } from './api';
import { facesOf } from './faces';
import { parseInvite, saveJoining, useJoining, type Invite } from './invites';
import { NameChoice } from './NameChoice';
import { refusalText } from './refused';
import { useAccount } from './session';
import { PrivacyLink } from '../privacy/PrivacyLink';
import { SignInButton } from './SignInButton';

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
  return invite ? <Invited key={invite.secret} invite={invite} /> : <Failed why="invite-wrong" />;
}

/** An invite that opened nothing; `again` where another try may. */
function Failed({ why, again }: { why: Why; again?: () => void }) {
  const { t } = useI18n();
  return (
    <section className="welcome">
      <h1 className="wtitle">{t.group.inviteFailed}</h1>
      <p className="wsub" role="alert">
        {refusalText(why)}
      </p>
      {again && why !== 'invite-wrong' && (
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

/** What the invite opens, or `inside` for one who is in that game already. */
async function lookAt(invite: Invite, signedIn: boolean): Promise<Answer<InviteView | 'inside'>> {
  const mine = signedIn ? await fetchGroups() : null;
  return mine?.ok && mine.body.some((g) => g.id === invite.id)
    ? { ok: true, body: 'inside' }
    : fetchInvite(invite);
}

/** Whose invite it is, and then which name in it is mine. */
function Invited({ invite }: { invite: Invite }) {
  const { t } = useI18n();
  const signedIn = useAccount() !== null;
  const {
    body: found,
    why,
    again,
  } = useAnswer(() => lookAt(invite, signedIn), { about: String(signedIn) });
  const inside = found === 'inside';
  useEffect(() => {
    if (inside) enter(invite.id);
  }, [inside, invite.id]);

  if (why) return <Failed why={why} again={again} />;
  if (!found || inside) return <Loading />;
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
