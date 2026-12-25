import type { GroupSummary } from '../../shared/view';
import { Dialog } from '../components/Dialog';
import { EmojiGrid } from '../components/EmojiGrid';
import { ActLine, OpenLine, PickLine } from '../components/Line';
import { useI18n } from '../i18n/context';
import { LANGUAGE_NAMES, LANGUAGES } from '../i18n/strings';
import { close, open as go } from '../router/route';
import { useTheme } from '../theme/theme';
import { install, useCanInstall } from '../ui/install';
import { deleteAccount, signOut } from './account';
import { saveFirstLook, useFirstLook } from './firstLook';
import { Passport } from './Passport';
import { PrivacyLink } from './PrivacyLink';
import { useAccount } from './session';

/** What is mine in every game: my trips, the look, the language, the app, and the account. */
export function AccountDialog({
  open,
  groups,
}: {
  open: boolean;
  groups: readonly GroupSummary[];
}) {
  const { t, language, setLanguage } = useI18n();
  const { choice, choose } = useTheme();
  const account = useAccount();
  const canInstall = useCanInstall();
  const emoji = useFirstLook();
  return (
    <Dialog id="accountDlg" open={open} onClose={close} title={account?.name || t.group.account}>
      <Passport groups={groups} />
      <div className="lines">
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
      </div>
      <div className="lines">
        <ActLine
          name="how"
          icon="❓"
          color="#ff4d6d"
          label={t.howPlain}
          run={() => go('account/how')}
        />
        {canInstall && (
          <ActLine
            name="install"
            icon="📲"
            color="#ffb703"
            label={t.install}
            run={() => {
              close();
              void install();
            }}
          />
        )}
        <OpenLine
          id="firstLook"
          icon="🎨"
          color="#4cc9f0"
          label={t.firstLook}
          value={emoji ?? t.firstLookNone}
        >
          {/* The chosen one, again, is none. */}
          <EmojiGrid
            mine={emoji}
            onChoose={(next) => saveFirstLook(next === emoji ? null : next)}
          />
        </OpenLine>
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
        <span id="version" dir="ltr">
          v{__APP_VERSION__}
        </span>
      </div>
    </Dialog>
  );
}
