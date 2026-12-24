import { Dialog } from '../components/Dialog';
import { useI18n } from '../i18n/context';
import { close } from '../router/route';

export function HowDialog({ open }: { open: boolean }) {
  const { t } = useI18n();
  return (
    <Dialog id="howDlg" open={open} onClose={close} title={t.howTitle}>
      <ol className="steps" id="steps">
        {t.steps.map(({ emoji, title, text }) => (
          <li key={emoji}>
            <span className="se">{emoji}</span>
            <span>
              <b>{title}</b>
              <br />
              <span className="muted">{text}</span>
            </span>
          </li>
        ))}
      </ol>
      <button type="button" onClick={close}>
        {t.gotIt}
      </button>
    </Dialog>
  );
}
