import { renderToStaticMarkup } from 'react-dom/server';
import { I18nContext } from '../i18n/context';
import { en } from '../i18n/en';
import { he } from '../i18n/he';
import { LANGUAGES } from '../i18n/strings';
import { SignInScreen } from '../server/SignInScreen';

const words = { he, en };

/** The first screen as the page itself holds it, in each language: drawn at the build (scripts/early.ts). */
export const screens = () =>
  LANGUAGES.map((language) => {
    const t = words[language];
    const html = renderToStaticMarkup(
      <I18nContext.Provider value={{ language, t, setLanguage: () => undefined }}>
        <main className="early" dir={t.dir}>
          <SignInScreen />
        </main>
      </I18nContext.Provider>,
    );
    return { name: language, html };
  });
