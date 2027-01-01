import { useI18n } from '../i18n/context';
import { open } from '../router/route';
import { useFriends } from './friends/known';
import { useAccount } from './session';

/** At the header's end at home, as in a game: my friends, what is mine, and the settings. */
export function HomeCorner() {
  const { t } = useI18n();
  const waiting = useFriends()?.asking.length ?? 0;
  if (!useAccount()) return null;
  return (
    <span className="corner">
      <button
        type="button"
        className="ghost"
        id="friends"
        aria-label={waiting ? t.friends.waiting(waiting) : t.friends.title}
        onClick={() => open('friends')}
      >
        👥
        {waiting > 0 && <b aria-hidden="true">{waiting}</b>}
      </button>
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
