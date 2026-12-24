import { parts } from '@backend';
import { Choice } from '../components/Choice';
import { MenuItem } from '../components/MenuItem';
import { useI18n } from '../i18n/context';
import { LANGUAGE_NAMES, LANGUAGES } from '../i18n/strings';
import { replace } from '../router/route';
import { openDialog } from '../store/store';
import { useTheme } from '../theme/theme';
import { install, useCanInstall } from '../ui/install';

/** Everyone's: my emoji, how to play, the look, the language, and leaving. */
export function MyTab() {
  const { t, language, setLanguage } = useI18n();
  const { choice, choose } = useTheme();
  const canInstall = useCanInstall();
  return (
    <section className="pane menu" id="setMenu">
      <MenuItem name="look" label={t.changeEmoji} run={() => openDialog({ kind: 'look' })} />
      {canInstall && <MenuItem name="install" label={t.install} run={() => void install()} />}
      <button type="button" className="ghost" data-set="howto" onClick={() => replace('how')}>
        {t.howTitle}
      </button>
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
      <hr />
      <parts.Leaving />
      <p className="muted version" id="version" dir="ltr">
        v{__APP_VERSION__}
      </p>
    </section>
  );
}
