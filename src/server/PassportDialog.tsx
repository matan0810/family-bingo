import type { GroupSummary } from '../../shared/view';
import { Dialog } from '../components/Dialog';
import { useI18n } from '../i18n/context';
import { close } from '../router/route';
import { Passport } from './Passport';

export function PassportDialog({
  open,
  groups,
}: {
  open: boolean;
  groups: readonly GroupSummary[];
}) {
  const { t } = useI18n();
  return (
    <Dialog id="passportDlg" className="sheet" open={open} onClose={close} title={t.passport.title}>
      <Passport groups={groups} />
    </Dialog>
  );
}
