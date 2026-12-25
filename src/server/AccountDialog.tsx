import { Appearance } from '../components/Appearance';
import { Dialog } from '../components/Dialog';
import { MenuItem } from '../components/MenuItem';
import { useI18n } from '../i18n/context';
import { close } from '../router/route';
import { install, useCanInstall } from '../ui/install';
import { AccountItems } from './AccountItems';
import { useAccount } from './session';

/** What is mine in every game: the look, the language, the app on my phone, and the account. */
export function AccountDialog({ open }: { open: boolean }) {
  const { t } = useI18n();
  const account = useAccount();
  const canInstall = useCanInstall();
  return (
    <Dialog id="accountDlg" open={open} onClose={close} title={account?.name || t.group.account}>
      <div className="menu">
        {canInstall && <MenuItem name="install" label={t.install} run={() => void install()} />}
        <Appearance />
        <hr />
        <AccountItems />
        <p className="muted version" id="version" dir="ltr">
          v{__APP_VERSION__}
        </p>
      </div>
    </Dialog>
  );
}
