import { useState } from 'react';
import type { AdminOverview } from '../../../shared/admin';
import { LIMITS } from '../../../shared/limits';
import { MESSAGE_DAYS, type SiteMessage } from '../../../shared/site';
import { Choice } from '../../components/Choice';
import { Field } from '../../components/Field';
import { useSending } from '../../hooks/sending';
import { useI18n } from '../../i18n/context';
import { putUpMessage, takeDownMessage } from './actions';

interface Props {
  now: SiteMessage | null;
  onChange: (site: AdminOverview) => void;
}

/** A line to everyone, at the top of the site for as long as is chosen, or till it is taken down. */
export function MessageForm({ now, onChange }: Props) {
  const { t } = useI18n();
  const [he, setHe] = useState('');
  const [en, setEn] = useState('');
  const [days, setDays] = useState<(typeof MESSAGE_DAYS)[number]>(1);
  const { busy, run, submit } = useSending();
  const when = new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium', timeStyle: 'short' });

  const change = async (asked: Promise<AdminOverview | undefined>) => {
    const site = await asked;
    if (site) onChange(site);
    return site;
  };
  const send = async () => {
    const more = en.trim();
    if (!(await change(putUpMessage({ he: he.trim(), ...(more && { en: more }), days })))) return;
    setHe('');
    setEn('');
  };
  return (
    <section aria-labelledby="message">
      <h3 id="message">{t.admin.message}</h3>
      {now ? (
        <>
          <div className="inv" id="messageNow">
            <b lang="he" dir="auto">
              {now.he}
            </b>
            {now.en !== undefined && (
              <span lang="en" dir="auto">
                {now.en}
              </span>
            )}
          </div>
          <p className="muted">{t.admin.until(when.format(now.until))}</p>
          <div className="row">
            <button
              type="button"
              className="ghost"
              id="takeDown"
              disabled={busy}
              onClick={() => void run(() => change(takeDownMessage()))}
            >
              {t.admin.takeDown}
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={submit(send)}>
          <p className="muted">{t.admin.messageNote}</p>
          <Field
            id="messageHe"
            lang="he"
            label={t.admin.inHebrew}
            maxLength={LIMITS.message}
            value={he}
            onChange={setHe}
          />
          <Field
            id="messageEn"
            lang="en"
            label={t.admin.inEnglish}
            maxLength={LIMITS.message}
            value={en}
            onChange={setEn}
          />
          <Choice
            name="days"
            label={t.admin.stays}
            value={days}
            onChoose={setDays}
            options={MESSAGE_DAYS.map((n) => ({ value: n, label: t.admin.days(n) }))}
          />
          <div className="row">
            <button type="submit" id="putUp" className="wide" disabled={busy || !he.trim()}>
              {t.admin.putUp}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
