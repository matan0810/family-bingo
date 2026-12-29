import { useI18n } from '../i18n/context';
import { open } from '../router/route';
import { useAccount } from './session';

/** At the header's end at home, as in a game: what is mine, and the settings. */
export function HomeCorner() {
  const { t } = useI18n();
  if (!useAccount()) return null;
  return (
    <span className="corner">
      <button
        type="button"
        className="ghost"
        id="myPassport"
        aria-label={t.passport.title}
        onClick={() => open('passport')}
      >
        🧳
      </button>
      <button
        type="button"
        className="ghost"
        id="account"
        aria-label={t.group.account}
        onClick={() => open('account')}
      >
        ⚙️
      </button>
    </span>
  );
}
