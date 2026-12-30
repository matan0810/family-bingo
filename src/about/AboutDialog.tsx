import './about.css';
import { Dialog } from '../components/Dialog';
import { useI18n } from '../i18n/context';
import { PrivacyLink } from '../privacy/PrivacyLink';
import { close } from '../router/route';

/** What the site is, its version and privacy, and whose free work is in it. */
export function AboutDialog({ open }: { open: boolean }) {
  const { t } = useI18n();
  return (
    <Dialog id="aboutDlg" className="sheet" open={open} onClose={close} title={t.about.title}>
      <p>{t.about.what}</p>
      <dl className="about-site">
        <dt>{t.about.version}</dt>
        <dd id="version" dir="ltr">
          v{__APP_VERSION__}
        </dd>
        <dt>{t.privacy}</dt>
        <dd>
          <PrivacyLink>{t.privacyTitle}</PrivacyLink>
        </dd>
        <dt>{t.about.credits}</dt>
        <dd>
          {t.about.work}{' '}
          <a href={`${import.meta.env.BASE_URL}licenses.txt`} target="_blank" rel="noreferrer">
            {t.about.licences}
          </a>
        </dd>
      </dl>
    </Dialog>
  );
}
