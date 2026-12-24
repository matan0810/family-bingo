import { useI18n } from '../i18n/context';
import { open } from '../router/route';
import { History } from './History';

/** What ends every phase's screen: past games, and how to play. */
export function Tail() {
  const { t } = useI18n();
  return (
    <>
      <History />
      <p className="howto">
        <button type="button" className="ghost" data-act="howto" onClick={() => open('how')}>
          {t.howTitle}
        </button>
      </p>
    </>
  );
}
