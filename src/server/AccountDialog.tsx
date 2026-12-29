import { LIMITS } from '../../shared/limits';
import type { GroupSummary } from '../../shared/view';
import { Dialog } from '../components/Dialog';
import { EmojiForm } from '../components/EmojiForm';
import { ActLine, ButtonLine, GoLine, PickLine } from '../components/Line';
import { useI18n } from '../i18n/context';
import { again } from '../load/again';
import { later } from '../load/later';
import { LANGUAGE_NAMES, LANGUAGES } from '../i18n/strings';
import { back, close, useRoute } from '../router/route';
import { useTheme } from '../theme/theme';
import { install, useCanInstall } from '../ui/install';
import { deleteAccount, signOut } from './account';
import { saveFirstLook, useFirstLook } from './firstLook';
import { Passport } from './Passport';
import { PrivacyLink } from './PrivacyLink';
import { ReportForm } from './ReportForm';
import { useAccount } from './session';
import { useMe } from './siteAdmin';

/** Of the site's admin alone, so nobody else downloads it. */
const admin = again(() => import('./admin/AdminPage'), 'AdminPage');
const AdminPage = later(async () => (await admin()).AdminPage);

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
  const page = useRoute().parts[1];
  const me = useMe(open);
  if (page === 'admin')
    return (
      <Dialog
        id="accountDlg"
        className="sheet"
        open={open}
        onClose={close}
        onBack={() => back('account')}
        title={t.admin.title}
      >
        <AdminPage props={{ me }} waiting={<p className="muted">{t.loading}</p>} />
      </Dialog>
    );
  if (page === 'report')
    return (
      <Dialog
        id="accountDlg"
        className="sheet"
        open={open}
        onClose={close}
        onBack={() => back('account')}
        title={t.pages.report}
      >
        <ReportForm screen="home" menu="account" />
      </Dialog>
    );
  if (page === 'emoji')
    return (
      <Dialog
        id="accountDlg"
        className="sheet"
        open={open}
        onClose={close}
        onBack={() => back('account')}
        title={t.firstLook}
      >
        <p className="muted">{t.firstLookNote}</p>
        <EmojiForm
          mine={emoji}
          optional
          onSave={(next) => {
            saveFirstLook(next);
            back('account');
            return true;
          }}
        />
      </Dialog>
    );
  return (
    <Dialog
      id="accountDlg"
      className="sheet"
      open={open}
      onClose={close}
      title={account?.name || t.group.account}
    >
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
        <GoLine
          to="account/emoji"
          icon="🎨"
          color="#4cc9f0"
          label={t.firstLook}
          value={emoji ?? t.firstLookNone}
        />
        <GoLine to="account/how" icon="❓" color="#ff4d6d" label={t.howPlain} />
        <GoLine to="account/report" icon="🐞" color="#f97316" label={t.pages.report} />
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
        {me?.admin && <GoLine to="account/admin" icon="🛡️" color="#94a3b8" label={t.admin.title} />}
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
      <p className="foot">{t.group.idleNote(LIMITS.idleYears)}</p>
    </Dialog>
  );
}
