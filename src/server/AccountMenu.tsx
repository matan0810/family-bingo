import { ActLine, ButtonLine, GoLine, PickLine } from '../components/Line';
import { useI18n } from '../i18n/context';
import { LANGUAGE_NAMES, LANGUAGES } from '../i18n/strings';
import { useTheme } from '../theme/theme';
import { install, useCanInstall } from '../ui/install';
import { deleteAccount, signOut } from './account';
import { useFirstLook } from './firstLook';
import { PrivacyLink } from '../privacy/PrivacyLink';

/** How to play, the settings, about, and signing out: the order of every site of the owner's. */
export function AccountMenu({ admin }: { admin: boolean }) {
  const { t, language, setLanguage } = useI18n();
  const { choice, choose } = useTheme();
  const canInstall = useCanInstall();
  const emoji = useFirstLook();
  return (
    <>
      <div className="lines">
        <GoLine to="account/how" icon="❓" color="#ff4d6d" label={t.howPlain} />
        <PickLine
          name="theme"
          icon="🌗"
          color="#a78bfa"
          label={t.theme}
          value={choice ?? 'device'}
          onChoose={(next) => choose(next === 'device' ? null : next)}
          options={[
            { value: 'device', label: t.themeDevice },
            { value: 'light', label: t.themeLight },
            { value: 'dark', label: t.themeDark },
          ]}
        />
        <PickLine
          name="language"
          icon="🌍"
          color="#22c55e"
          label={t.language}
          value={language}
          onChoose={setLanguage}
          options={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l], lang: l }))}
        />
        <GoLine
          to="account/emoji"
          icon="🎨"
          color="#4cc9f0"
          label={t.firstLook}
          value={emoji ?? t.firstLookNone}
        />
        {canInstall && (
          <ButtonLine
            name="install"
            icon="📲"
            color="#ffb703"
            label={t.install}
            act={t.installAct}
            run={() => void install()}
          />
        )}
      </div>
      <div className="lines">
        <GoLine to="account/report" icon="🐞" color="#f97316" label={t.pages.report} />
        <GoLine to="about" icon="ℹ️" color="#38bdf8" label={t.about.title} />
        {admin && <GoLine to="account/admin" icon="🛡️" color="#94a3b8" label={t.admin.title} />}
      </div>
      <div className="lines">
        <ActLine
          name="logout"
          icon="🚪"
          color="#888888"
          label={t.logout}
          run={() => void signOut()}
        />
      </div>
      <div className="foot">
        <PrivacyLink />
        <button type="button" data-set="delete-account" onClick={() => void deleteAccount()}>
          {t.group.deleteAccount}
        </button>
      </div>
    </>
  );
}
