import { useI18n } from '../i18n/context';
import { GoogleMark } from './GoogleMark';
import { startSignIn, type Back } from './signIn';

export function SignInButton({ back }: { back: Back }) {
  const { t } = useI18n();
  return (
    <button type="button" className="google" onClick={() => void startSignIn(back)}>
      <GoogleMark size={20} />
      {t.group.signIn}
    </button>
  );
}
