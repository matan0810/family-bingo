import { useI18n } from '../i18n/context';
import { LANGUAGE_NAMES, LANGUAGES } from '../i18n/strings';
import { useTheme } from '../theme/theme';
import { Choice } from './Choice';

/** How the site looks on this device: light or dark, and the language. */
export function Appearance() {
  const { t, language, setLanguage } = useI18n();
  const { choice, choose } = useTheme();
  return (
    <>
      <Choice
        name="theme"
        label={t.theme}
        value={choice}
        onChoose={choose}
        options={[
          { value: null, label: t.themeDevice },
          { value: 'light', label: t.themeLight },
          { value: 'dark', label: t.themeDark },
        ]}
      />
      <Choice
        name="language"
        label={t.language}
        value={language}
        onChoose={setLanguage}
        options={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l], lang: l }))}
      />
    </>
  );
}
