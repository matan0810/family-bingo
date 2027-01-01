import { useEffect } from 'react';
import { fetchFriends } from './friends/known';
import type { InvitationView, InviteView } from '../../shared/view';
import { Loading } from '../components/Loading';
import { useAnswer } from '../hooks/answer';
import { useSending } from '../hooks/sending';
import { useI18n } from '../i18n/context';
import { replace, useRoute } from '../router/route';
import { acceptInvitation, enter, fetchGroups, fetchInvitations, fetchInvite } from './account';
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

/** What the link opens, and the name that waits in it for me, if the owner invited me by name. */
type Found = InviteView & { mine?: InvitationView };

/** What the invite opens, or `inside` for one who is in that game already. */
async function lookAt(invite: Invite, signedIn: boolean): Promise<Answer<Found | 'inside'>> {
  if (!signedIn) return fetchInvite(invite);
  const [groups, invitations] = await Promise.all([
    fetchGroups(),
    fetchInvitations(),
    // For the nickname of my card.
    fetchFriends(),
  ]);
  if (groups.ok && groups.body.some((g) => g.id === invite.id)) return { ok: true, body: 'inside' };
  const found = await fetchInvite(invite);
  const mine = invitations.ok && invitations.body.find((one) => one.group === invite.id);
  return found.ok && mine ? { ok: true, body: { ...found.body, mine } } : found;
}

/** The name is known already: one tap, and in. */
function JoinAs({ mine, onRefused }: { mine: InvitationView; onRefused: () => void }) {
  const { t } = useI18n();
  const { busy, run } = useSending();
  return (
    <>
      <p className="wsub">{t.group.from(mine.from)}</p>
      <button
        type="button"
        className="go"
        data-act="accept"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            if (!(await acceptInvitation(mine))) onRefused();
          })
        }
      >
        {t.group.joinAs(mine.name)}
      </button>
    </>
  );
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
      {signedIn && found.mine && <JoinAs mine={found.mine} onRefused={again} />}
      {signedIn && !found.mine && <NameChoice invite={invite} view={found} onRefused={again} />}
      {!signedIn && (
        <>
          <p className="wsub">{t.group.signInToJoin}</p>
          <SignInButton back="join" />
          <PrivacyLink />
        </>
      )}
    </section>
  );
}
