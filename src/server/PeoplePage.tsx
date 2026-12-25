import { can } from '../../shared/capabilities';
import { useI18n } from '../i18n/context';
import { useView } from './group';
import { InviteBox } from './InviteBox';
import { acceptOffer } from './manage';
import { Members } from './Members';

/** Who is in the game, for everyone, and to each role what it may do about them. */
export function PeoplePage() {
  const { t } = useI18n();
  const view = useView();
  const role = view?.members.find((m) => m.id === view.me)?.role;
  if (!view || !role) return null;
  return (
    <div id="grp">
      {view.offeredTo === view.me && (
        <div className="next">
          <h3>{t.group.offered}</h3>
          <button
            type="button"
            className="wide"
            data-grp="accept"
            onClick={() => void acceptOffer()}
          >
            {t.group.accept}
          </button>
        </div>
      )}
      {can(role, 'invite.rotate') && <InviteBox view={view} />}
      <Members view={view} role={role} />
    </div>
  );
}
