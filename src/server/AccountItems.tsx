import { Fold } from '../components/Fold';
import { useI18n } from '../i18n/context';
import { deleteAccount, signOut } from './account';
import { PrivacyLink } from './PrivacyLink';

export function AccountItems() {
  const { t } = useI18n();
  return (
    <>
      <button type="button" className="ghost" data-set="logout" onClick={() => void signOut()}>
        {t.logout}
      </button>
      <PrivacyLink />
      <Fold id="accountDanger" className="danger" title={t.danger}>
        <button
          type="button"
          className="ghost warn"
          data-set="delete-account"
          onClick={() => void deleteAccount()}
        >
          {t.group.deleteAccount}
        </button>
      </Fold>
    </>
  );
}
