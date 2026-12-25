import { useI18n } from '../i18n/context';
import { open } from '../router/route';
import { useAccount } from './session';

/** At the header's end at home, where a game has its settings. */
export function AccountButton() {
  const { t } = useI18n();
  if (!useAccount()) return null;
  return (
    <button type="button" className="ghost" id="account" onClick={() => open('account')}>
      {t.group.account}
    </button>
  );
}
