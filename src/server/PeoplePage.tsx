import { can } from '../../shared/capabilities';
import { useView } from './group';
import { InviteBox } from './InviteBox';
import { Members } from './Members';

/** Who is in the game, for everyone, and to each role what it may do about them. */
export function PeoplePage() {
  const view = useView();
  const role = view?.members.find((m) => m.id === view.me)?.role;
  if (!view || !role) return null;
  return (
    <div id="grp">
      {can(role, 'invite.read') && <InviteBox view={view} renews={can(role, 'invite.rotate')} />}
      <Members view={view} role={role} />
    </div>
  );
}
