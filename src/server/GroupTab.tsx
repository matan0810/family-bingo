import { can } from '../../shared/capabilities';
import { useI18n } from '../i18n/context';
import { GroupDanger } from './GroupDanger';
import { GroupLog } from './GroupLog';
import { GroupTitle } from './GroupTitle';
import { useView } from './group';
import { InviteBox } from './InviteBox';
import { acceptOffer } from './manage';
import { Members } from './Members';

/** The group: who is in it for everyone, and to each role what it may do. */
export function GroupTab() {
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
      {can(role, 'settings.write') && <GroupTitle key={view.title} title={view.title} />}
      {can(role, 'invite.rotate') && <InviteBox view={view} />}
      <Members view={view} role={role} />
      {can(role, 'audit.read') && <GroupLog view={view} />}
      {can(role, 'group.delete') && <GroupDanger writing={view.status === 'entry'} />}
    </section>
  );
}
