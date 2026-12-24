import { MiniCard } from '../components/MiniCard';
import { useI18n } from '../i18n/context';
import { open } from '../router/route';
import { PrivacyLink } from './PrivacyLink';
import { SignInButton } from './SignInButton';

/** The first thing a new visitor sees. */
export function SignInScreen() {
  const { t } = useI18n();
  return (
    <section className="welcome">
      <MiniCard />
      <h1 className="wtitle">{t.brand}</h1>
      <p className="wsub">
        {t.welcomeGuess}
        <br />
        {t.welcomeMark}
      </p>
      <SignInButton back="" />
      <p className="howto">
        <button type="button" className="ghost" data-act="howto" onClick={() => open('how')}>
          {t.howTitle}
        </button>
      </p>
      <PrivacyLink />
    </section>
  );
}
