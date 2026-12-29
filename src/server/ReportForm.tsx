import { useState } from 'react';
import { LIMITS } from '../../shared/limits';
import type { Report } from '../../shared/reports';
import { useSending } from '../hooks/sending';
import { useI18n } from '../i18n/context';
import { backFromHere } from '../router/route';
import { toast } from '../ui/toast';
import { call } from './api';
import { accepted } from './refused';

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
  const { busy, submit } = useSending();
  const send = async () => {
    const done = backFromHere(menu);
    const report: Report = { words: words.trim(), screen, version: __APP_VERSION__ };
    const answer = await call('POST', '/reports', { body: report });
    if (!accepted(answer, { busy: t.report.many(LIMITS.reportsPerDay) })) return;
    done();
    toast(t.report.sent);
  };
  return (
    <form id="report" onSubmit={submit(send)}>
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
