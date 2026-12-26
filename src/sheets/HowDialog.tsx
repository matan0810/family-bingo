import { Dialog } from '../components/Dialog';
import { useI18n } from '../i18n/context';
import { back, close, useRoute } from '../router/route';

export function HowDialog({ open }: { open: boolean }) {
  const { t } = useI18n();
  const [screen, over] = useRoute().parts;
  const shut = () => {
    if (over !== undefined && (screen === 'account' || screen === 'settings')) back(screen);
    else close();
  };
  return (
    <Dialog id="howDlg" open={open} onClose={shut} title={t.howTitle}>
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
      <button type="button" onClick={shut}>
        {t.gotIt}
      </button>
    </Dialog>
  );
}
