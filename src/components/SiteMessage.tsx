import { useI18n } from '../i18n/context';
import { useNews } from '../server/news';

/** What the site's admin tells everyone, at the top of every screen until its time is over. */
export function SiteMessage() {
  const { t, language } = useI18n();
  const message = useNews();
  if (!message) return null;
  const english = language === 'en' ? message.en : undefined;
  return (
    <aside id="news" className="inv news" aria-label={t.siteMessage}>
      <b lang={english ? 'en' : 'he'} dir="auto">
        {english ?? message.he}
      </b>
    </aside>
  );
}
