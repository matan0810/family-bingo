import { Fold } from '../components/Fold';
import { useI18n } from '../i18n/context';
import { deleteGroup, exportGroup, wipeHistory, wipeTrip } from './manage';

/** Every wipe takes the group's name, typed. */
export function GroupDanger({ writing }: { writing: boolean }) {
  const { t } = useI18n();
  const button = (name: string, label: string, run: () => Promise<unknown>, disabled = false) => (
    <button
      type="button"
      className={name === 'export' ? 'ghost' : 'ghost warn'}
      data-grp={name}
      disabled={disabled}
      onClick={() => void run()}
    >
      {label}
    </button>
  );
  return (
    <Fold id="grpDanger" className="danger" title={t.danger}>
      <p className="muted">{t.group.dangerNote}</p>
      <div className="row">
        {button('export', t.backup, exportGroup)}
        {button('wipe', t.wipe, wipeTrip, !writing)}
        {button('wipeHist', t.wipeHistory, wipeHistory)}
        {button('delete', t.group.delete, deleteGroup)}
      </div>
    </Fold>
  );
}
