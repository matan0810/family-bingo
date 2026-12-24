import { Appearance } from '../components/Appearance';
import { Dialog } from '../components/Dialog';
import { useI18n } from '../i18n/context';
import { close } from '../router/route';
import { AccountItems } from './AccountItems';
import { useAccount } from './session';

/** The settings there are without a group: the look, and the account. */
export function AccountDialog({ open }: { open: boolean }) {
  const { t } = useI18n();
  const account = useAccount();
  return (
    <Dialog id="accountDlg" open={open} onClose={close} title={account?.name || t.group.account}>
      <div className="menu">
        <Appearance />
        <hr />
        <AccountItems />
      </div>
    </Dialog>
  );
}
