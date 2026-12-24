import { MenuItem } from '../components/MenuItem';
import { useI18n } from '../i18n/context';
import { open } from '../router/route';
import { quitGroup } from './account';
import { AccountItems } from './AccountItems';
import { useView } from './group';

export function Leaving() {
  const { t } = useI18n();
  const view = useView();
  // The owner hands the group over first, or deletes it.
  const owner = view?.members.find((m) => m.id === view.me)?.role === 'owner';
  return (
    <>
      <MenuItem name="groups" label={t.group.toMine} run={() => open('groups')} />
      {!owner && (
        <button type="button" className="ghost" data-set="quit" onClick={() => void quitGroup()}>
          {t.group.quit}
        </button>
      )}
      <AccountItems />
    </>
  );
}
