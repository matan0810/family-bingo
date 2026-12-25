import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/context';
import { replace, useRoute } from '../router/route';
import { Loading } from '../screens/Waiting';
import { backOf, finishSignIn } from './signIn';
import { PrivacyLink } from './PrivacyLink';
import { SignInButton } from './SignInButton';

/** Back from Google: on with it, or what went wrong and another try. */
export function SignedScreen() {
  const { parts, params } = useRoute();
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  const code = parts[1];
  useEffect(() => {
    if (code === undefined) return;
    void finishSignIn(code).then((back) => {
      if (back === null) setFailed(true);
      else replace(back);
    });
  }, [code]);
  if (code !== undefined && !failed) return <Loading />;
  const error = params.get('error');
  return (
    <section className="welcome">
      <h1 className="wtitle">{t.group.signInFailed}</h1>
      <p className="wsub" role="alert">
        {error === 'cancelled'
          ? t.group.signInCancelled
          : error === 'unavailable'
            ? t.group.signInUnavailable
            : t.group.signInExpired}
      </p>
      <SignInButton back={backOf(params.get('back'))} />
      <PrivacyLink />
    </section>
  );
}
