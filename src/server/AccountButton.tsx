import { useI18n } from '../i18n/context';
import { open } from '../router/route';
import { useAccount } from './session';

/** At the header's end before a game is open, where a game has the player's settings. */
export function AccountButton() {
  const { t } = useI18n();
  const account = useAccount();
  if (!account) return null;
  return (
    <button
      type="button"
      className="ghost"
      id="account"
      title={t.settings}
      onClick={() => open('groups/account')}
    >
      {account.name || t.group.account} ⚙️
    </button>
  );
}
