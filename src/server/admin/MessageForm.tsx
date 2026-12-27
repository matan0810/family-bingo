import { useState, type FormEvent } from 'react';
import type { AdminOverview } from '../../../shared/admin';
import { LIMITS } from '../../../shared/limits';
import { MESSAGE_DAYS, type SiteMessage } from '../../../shared/site';
import { Choice } from '../../components/Choice';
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
  const [busy, setBusy] = useState(false);
  const when = new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium', timeStyle: 'short' });

  const run = async (change: Promise<AdminOverview | undefined>) => {
    setBusy(true);
    const site = await change;
    setBusy(false);
    if (site) onChange(site);
    return site;
  };
  const send = async (event: FormEvent) => {
    event.preventDefault();
    const more = en.trim();
    if (!(await run(putUpMessage({ he: he.trim(), ...(more && { en: more }), days })))) return;
    setHe('');
    setEn('');
  };
  const field = (id: string, lang: string, label: string, value: string, set: typeof setHe) => (
    <>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        className="field"
        id={id}
        lang={lang}
        dir="auto"
        autoComplete="off"
        maxLength={LIMITS.message}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </>
  );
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
              onClick={() => void run(takeDownMessage())}
            >
              {t.admin.takeDown}
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={(e) => void send(e)}>
          <p className="muted">{t.admin.messageNote}</p>
          {field('messageHe', 'he', t.admin.inHebrew, he, setHe)}
          {field('messageEn', 'en', t.admin.inEnglish, en, setEn)}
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
