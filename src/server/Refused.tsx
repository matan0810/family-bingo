import { useI18n } from '../i18n/context';
import type { Why } from './api';
import { refusalText } from './refused';

/** Why it did not come, and another try. */
export function Refused({ why, again }: { why: Why; again: () => void }) {
  const { t } = useI18n();
  return (
    <div className="row refused" role="alert">
      <span className="muted">{refusalText(why)}</span>
      <button type="button" className="ghost" data-act="again" onClick={again}>
        {t.group.again}
      </button>
    </div>
  );
}
