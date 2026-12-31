import { useEffect, useState } from 'react';
import { Loading } from '../components/Loading';
import { useI18n } from '../i18n/context';
import type { Strings } from '../i18n/strings';
import { replace, useRoute } from '../router/route';
import { useJoining } from './invites';
import { backOf, finishSignIn, type SignInError } from './signIn';
import { PrivacyLink } from '../privacy/PrivacyLink';
import { SignInButton } from './SignInButton';

function why(error: string | null, { group }: Strings): string {
  switch (error) {
    case 'cancelled':
      return group.signInCancelled;
    case 'unavailable':
      return group.signInUnavailable;
    case 'stopped':
      return group.signInStopped;
    case 'busy':
    case 'failed':
    case 'none':
      return group.refused[error];
    default:
      return group.signInExpired;
  }
}

/** Back from Google: on with it, or what went wrong and another try. */
export function SignedScreen() {
  const { parts, params } = useRoute();
  const { t } = useI18n();
  const joining = useJoining();
  const [failed, setFailed] = useState<SignInError | null>(null);
  const code = parts[1];
  useEffect(() => {
    if (code === undefined) return;
    void finishSignIn(code).then((ended) => {
      if ('error' in ended) setFailed(ended.error);
      else replace(ended.back);
    });
  }, [code]);
  if (code !== undefined && !failed) return <Loading />;
  // The address says where to go back to only when the server sent the person back with an error.
  const back = failed ? (joining ? 'join' : '') : backOf(params.get('back'));
  return (
    <section className="welcome">
      <h1 className="wtitle">{t.group.signInFailed}</h1>
      <p className="wsub" role="alert">
        {why(failed ?? params.get('error'), t)}
      </p>
      <SignInButton back={back} />
      <PrivacyLink />
    </section>
  );
}
