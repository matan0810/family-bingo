import { MenuItem } from '../components/MenuItem';
import { useI18n } from '../i18n/context';
import { logout, switchPlayer } from './account';

export function Leaving() {
  const { t } = useI18n();
  return (
    <>
      <MenuItem name="switch" label={t.switchPlayer} run={switchPlayer} />
      <MenuItem name="logout" label={t.logout} run={() => void logout()} />
    </>
  );
}
