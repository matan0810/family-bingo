import { useState } from 'react';
import { LIMITS } from '../../shared/limits';
import type { Report } from '../../shared/reports';
import { useI18n } from '../i18n/context';
import { backFromHere } from '../router/route';
import { toast } from '../ui/toast';
import { call } from './api';
import { refusalText } from './group';

interface Props {
  /** Where it was opened from, by its name alone. */
  screen: Report['screen'];
  /** The menu it opened from. */
  menu: 'account' | 'settings';
}

/**
 * A problem, in a person's own words. The note asks for nothing personal and says that nobody can
 * be answered: the server does not know whose a report is.
 */
export function ReportForm({ screen, menu }: Props) {
  const { t } = useI18n();
  const [words, setWords] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    const done = backFromHere(menu);
    setBusy(true);
    const report: Report = { words: words.trim(), screen, version: __APP_VERSION__ };
    const answer = await call('POST', '/reports', { body: report });
    setBusy(false);
    if (answer.ok) done();
    toast(
      answer.ok
        ? t.report.sent
        : answer.why === 'busy'
          ? t.report.many(LIMITS.reportsPerDay)
          : refusalText(answer.why),
    );
  };
  return (
    <form
      id="report"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <label className="label" htmlFor="reportWords">
        {t.report.what}
      </label>
      <textarea
        id="reportWords"
        className="words"
        dir="auto"
        maxLength={LIMITS.report}
        aria-describedby="reportNote"
        value={words}
        onChange={(e) => setWords(e.target.value)}
      />
      <p className="muted" id="reportNote">
        {t.report.note}
      </p>
      <div className="row save">
        <button type="submit" disabled={busy || !words.trim()}>
          {t.report.send}
        </button>
      </div>
    </form>
  );
}
