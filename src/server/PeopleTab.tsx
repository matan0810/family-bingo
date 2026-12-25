import { can } from '../../shared/capabilities';
import { useI18n } from '../i18n/context';
import { openDialog } from '../store/store';
import { quitGroup } from './account';
import { useView } from './group';
import { InviteBox } from './InviteBox';
import { acceptOffer } from './manage';
import { Members } from './Members';

/** Who is in the game, for everyone, and to each role what it may do about them. */
export function PeopleTab() {
  const { t } = useI18n();
  const view = useView();
  const role = view?.members.find((m) => m.id === view.me)?.role;
  if (!view || !role) return null;
  return (
    <section className="pane" id="grp">
      {view.offeredTo === view.me && (
        <div className="next">
          <h3>{t.group.offered}</h3>
          <div className="row">
            <button type="button" data-grp="accept" onClick={acceptOffer}>
              {t.group.accept}
            </button>
          </div>
        </div>
      )}
      {can(role, 'invite.rotate') && <InviteBox view={view} />}
      <Members view={view} role={role} />
      <div className="row mine-row">
        <button
          type="button"
          className="ghost"
          data-set="look"
          onClick={() => openDialog({ kind: 'look' })}
        >
          {t.changeEmoji}
        </button>
        {/* The owner hands the game over first, or deletes it. */}
        {role !== 'owner' && (
          <button type="button" className="ghost" data-set="quit" onClick={() => void quitGroup()}>
            {t.group.quit}
          </button>
        )}
      </div>
    </section>
  );
}
