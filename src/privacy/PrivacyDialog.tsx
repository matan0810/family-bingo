import './privacy.css';
import { Dialog } from '../components/Dialog';
import { Loading } from '../components/Loading';
import { useAnswer } from '../hooks/answer';
import { useI18n } from '../i18n/context';
import { close } from '../router/route';
import { Refused } from '../server/Refused';
import { ADDRESS, fetchPrivacy } from './page';
import { Written } from './Written';

/** The shared privacy page, read here; where it cannot be, a link to it. */
export function PrivacyDialog({ open }: { open: boolean }) {
  const { t, language } = useI18n();
  const { body, why, again } = useAnswer(() => fetchPrivacy(language), {
    wanted: open,
    about: language,
  });
  return (
    <Dialog id="privacyDlg" className="sheet" open={open} onClose={close} title={t.privacyTitle}>
      {body ? (
        <div className="written">
          <Written nodes={body} />
        </div>
      ) : why ? (
        <>
          <Refused why={why} again={again} />
          <p>
            <a href={ADDRESS[language]} target="_blank" rel="noreferrer">
              {t.privacyPage}
            </a>
          </p>
        </>
      ) : (
        <Loading />
      )}
    </Dialog>
  );
}
