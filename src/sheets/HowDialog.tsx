import { Dialog } from '../components/Dialog';
import { Fold } from '../components/Fold';
import { useI18n } from '../i18n/context';
import { back, close, replace, useRoute } from '../router/route';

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
      <h3>{t.rulesTitle}</h3>
      <ul className="rules">
        {t.rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      <h3>{t.askedTitle}</h3>
      <div className="questions">
        {t.asked.map(({ q, a }) => (
          <Fold key={q} title={q}>
            <p>{a}</p>
          </Fold>
        ))}
      </div>
      <button type="button" onClick={shut}>
        {t.gotIt}
      </button>
      {screen === 'settings' && (
        <button
          type="button"
          className="quiet"
          data-go="settings/report"
          onClick={() => replace('settings/report')}
        >
          {t.pages.report}
        </button>
      )}
    </Dialog>
  );
}
